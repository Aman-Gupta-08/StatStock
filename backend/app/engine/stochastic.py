from dataclasses import dataclass
from datetime import timedelta
import logging
from typing import Any, Dict, List, Optional
import warnings

from arch import arch_model
import numpy as np
import pandas as pd
from statsmodels.tsa.arima.model import ARIMA

logger = logging.getLogger(__name__)


@dataclass
class MonteCarloResult:
    mc_prob_up: float
    daily_drift: float
    daily_volatility: float
    paths_summary: List[Dict[str, float]]


@dataclass
class ArimaResult:
    order_used: tuple[int, int, int]
    forecast_mean: List[float]
    lower_95: List[float]
    upper_95: List[float]
    used_fallback: bool


@dataclass
class StochasticResult:
    mc_prob_up: float
    garch_daily_vol: float
    garch_used_fallback: bool
    arima_order: tuple[int, int, int]
    arima_used_fallback: bool
    forecast_cone: List[Dict[str, Any]]


def estimate_garch_volatility(returns: pd.Series) -> tuple[float, bool]:
    """
    Estimate next-day conditional volatility via GARCH(1,1) on returns * 100.
    Falls back gracefully to 20-day rolling standard deviation if optimization fails.
    """
    clean_ret = returns.dropna().astype(float)
    fallback_vol = float(clean_ret.tail(20).std()) if len(clean_ret) >= 2 else 0.02
    fallback_vol = max(fallback_vol, 1e-4)

    if len(clean_ret) < 60 or clean_ret.std() < 1e-8:
        return fallback_vol, True

    scaled_returns = clean_ret * 100.0
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("ignore")
            model = arch_model(
                scaled_returns,
                vol="Garch",
                p=1,
                q=1,
                mean="Zero",
                dist="normal",
            )
            fitted = model.fit(disp="off", show_warning=False)
            forecast = fitted.forecast(horizon=1, reindex=False)
            next_var_scaled = float(forecast.variance.iloc[-1, 0])
        if not np.isfinite(next_var_scaled) or next_var_scaled <= 0:
            return fallback_vol, True
        daily_vol = float(np.sqrt(next_var_scaled) / 100.0)
        # Guard against explosive numerical estimates
        if not np.isfinite(daily_vol) or daily_vol <= 1e-6 or daily_vol > 0.25:
            return fallback_vol, True
        return daily_vol, False
    except Exception as exc:
        logger.info("GARCH(1,1) fallback triggered: %s", exc)
        return fallback_vol, True


def run_monte_carlo_gbm(
    closes: pd.Series,
    days: int = 7,
    n_simulations: int = 2000,
    garch_daily_vol: Optional[float] = None,
    seed: Optional[int] = None,
) -> MonteCarloResult:
    """
    Vectorized Geometric Brownian Motion Monte Carlo simulation over `days` trading days.
    Uses standard Ito log-return drift (mu - 0.5 * sigma^2) without double subtraction.
    """
    clean_close = closes.dropna().astype(float)
    if len(clean_close) < 20:
        raise ValueError("At least 20 closing prices are required for Monte Carlo GBM.")

    log_returns = np.log(clean_close / clean_close.shift(1)).dropna()
    mu = float(log_returns.mean())
    hist_sigma = float(log_returns.std())
    sigma = float(garch_daily_vol) if garch_daily_vol and garch_daily_vol > 0 else hist_sigma
    sigma = max(sigma, 1e-4)

    ito_drift = mu - 0.5 * (sigma ** 2)
    last_price = float(clean_close.iloc[-1])

    rng = np.random.default_rng(seed)
    z = rng.standard_normal((n_simulations, days))
    daily_log_shocks = ito_drift + sigma * z
    paths = last_price * np.exp(np.cumsum(daily_log_shocks, axis=1))

    mc_prob_up = float(np.mean(paths[:, -1] > last_price))

    paths_summary: List[Dict[str, float]] = []
    for day_idx in range(days):
        col = paths[:, day_idx]
        p2_5, p10, p25, p50, p75, p90, p97_5 = np.percentile(
            col, [2.5, 10.0, 25.0, 50.0, 75.0, 90.0, 97.5]
        )
        paths_summary.append(
            {
                "lower_95": round(float(p2_5), 4),
                "p10": round(float(p10), 4),
                "p25": round(float(p25), 4),
                "p50": round(float(p50), 4),
                "median": round(float(p50), 4),
                "p75": round(float(p75), 4),
                "p90": round(float(p90), 4),
                "upper_95": round(float(p97_5), 4),
            }
        )

    return MonteCarloResult(
        mc_prob_up=mc_prob_up,
        daily_drift=ito_drift,
        daily_volatility=sigma,
        paths_summary=paths_summary,
    )


def run_arima_forecast(closes: pd.Series, days: int = 7) -> ArimaResult:
    """
    Fit ARIMA(5,1,0) on historical closing prices with safe fallback to ARIMA(2,1,0)
    or random-walk drift if statsmodels raises convergence errors.
    """
    series = closes.dropna().astype(float).to_numpy()
    if len(series) < 30:
        raise ValueError("At least 30 closing prices are required for ARIMA.")

    # Cap history window to last 504 trading days (~2 years) for fast & stable fitting
    series_window = series[-504:]
    last_price = float(series_window[-1])

    for idx, order in enumerate([(5, 1, 0), (2, 1, 0)]):
        try:
            with warnings.catch_warnings():
                warnings.simplefilter("error")
                model = ARIMA(series_window, order=order)
                fitted = model.fit()
                fc = fitted.get_forecast(steps=days)
                mean_vals = np.asarray(fc.predicted_mean, dtype=float)
                conf_int = np.asarray(fc.conf_int(alpha=0.05), dtype=float)

            if np.all(np.isfinite(mean_vals)) and np.all(mean_vals > 0):
                return ArimaResult(
                    order_used=order,
                    forecast_mean=[round(float(v), 4) for v in mean_vals],
                    lower_95=[round(float(max(0.01, v)), 4) for v in conf_int[:, 0]],
                    upper_95=[round(float(max(0.01, v)), 4) for v in conf_int[:, 1]],
                    used_fallback=(idx > 0),
                )
        except Exception:
            # Retry without strict warning escalation before moving to simpler order
            try:
                with warnings.catch_warnings():
                    warnings.simplefilter("ignore")
                    model = ARIMA(series_window, order=order)
                    fitted = model.fit()
                    converged = bool(
                        getattr(fitted, "mle_retvals", {}).get("converged", True)
                    )
                    if converged:
                        fc = fitted.get_forecast(steps=days)
                        mean_vals = np.asarray(fc.predicted_mean, dtype=float)
                        conf_int = np.asarray(fc.conf_int(alpha=0.05), dtype=float)
                        if np.all(np.isfinite(mean_vals)) and np.all(mean_vals > 0):
                            return ArimaResult(
                                order_used=order,
                                forecast_mean=[round(float(v), 4) for v in mean_vals],
                                lower_95=[
                                    round(float(max(0.01, v)), 4)
                                    for v in conf_int[:, 0]
                                ],
                                upper_95=[
                                    round(float(max(0.01, v)), 4)
                                    for v in conf_int[:, 1]
                                ],
                                used_fallback=(idx > 0),
                            )
            except Exception as inner_exc:
                logger.info("ARIMA%s failed, trying fallback: %s", order, inner_exc)

    # Pure statistical random-walk fallback if all ARIMA orders fail
    diffs = np.diff(series_window)
    mean_diff = float(np.mean(diffs)) if len(diffs) > 0 else 0.0
    std_diff = float(np.std(diffs)) if len(diffs) > 0 else last_price * 0.015
    steps = np.arange(1, days + 1, dtype=float)
    mean_vals = np.maximum(0.01, last_price + mean_diff * steps)
    band = 1.96 * std_diff * np.sqrt(steps)
    return ArimaResult(
        order_used=(0, 1, 0),
        forecast_mean=[round(float(v), 4) for v in mean_vals],
        lower_95=[round(float(max(0.01, m - b)), 4) for m, b in zip(mean_vals, band)],
        upper_95=[round(float(m + b), 4) for m, b in zip(mean_vals, band)],
        used_fallback=True,
    )


def _next_business_dates(last_timestamp: pd.Timestamp, days: int) -> List[str]:
    dates: List[str] = []
    cursor = pd.Timestamp(last_timestamp).to_pydatetime()
    while len(dates) < days:
        cursor = cursor + timedelta(days=1)
        if cursor.weekday() < 5:
            dates.append(cursor.strftime("%Y-%m-%d"))
    return dates


def run_stochastic_suite(
    ohlcv_df: pd.DataFrame,
    days: int = 7,
    n_simulations: int = 2000,
    seed: Optional[int] = None,
) -> StochasticResult:
    """Run GARCH(1,1), 2,000-path Monte Carlo GBM, and ARIMA to build a 7-day forecast cone."""
    closes = ohlcv_df["Close"].astype(float)
    returns = closes.pct_change().dropna()

    garch_vol, garch_fallback = estimate_garch_volatility(returns)
    mc = run_monte_carlo_gbm(
        closes=closes,
        days=days,
        n_simulations=n_simulations,
        garch_daily_vol=garch_vol,
        seed=seed,
    )
    arima = run_arima_forecast(closes=closes, days=days)

    last_idx = pd.Timestamp(ohlcv_df.index[-1])
    future_dates = _next_business_dates(last_idx, days)

    forecast_cone: List[Dict[str, Any]] = []
    for i, date_str in enumerate(future_dates):
        mc_day = mc.paths_summary[i]
        arima_val = arima.forecast_mean[i]
        forecast_cone.append(
            {
                "date": date_str,
                "p10": mc_day["p10"],
                "p25": mc_day["p25"],
                "p50": mc_day["p50"],
                "p75": mc_day["p75"],
                "p90": mc_day["p90"],
                "lower_95": mc_day["lower_95"],
                "median": mc_day["median"],
                "upper_95": mc_day["upper_95"],
                "arimaForecast": arima_val,
            }
        )

    return StochasticResult(
        mc_prob_up=mc.mc_prob_up,
        garch_daily_vol=garch_vol,
        garch_used_fallback=garch_fallback,
        arima_order=arima.order_used,
        arima_used_fallback=arima.used_fallback,
        forecast_cone=forecast_cone,
    )
