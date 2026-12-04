import numpy as np
from sklearn.model_selection import TimeSeriesSplit

from app.engine.features import prepare_training_and_inference_frames
from app.engine.risk_levels import compute_risk_levels
from app.engine.stacking_model import train_and_predict_stacking
from app.engine.stochastic import (
    estimate_garch_volatility,
    run_arima_forecast,
    run_monte_carlo_gbm,
    run_stochastic_suite,
)
from app.models.enums import PredictionVerdict
from tests.conftest import make_synthetic_ohlcv


def test_monte_carlo_7day_cone_bounds():
    df = make_synthetic_ohlcv(n_days=250, seed=101)
    mc = run_monte_carlo_gbm(df["Close"], days=7, n_simulations=2000, seed=42)

    assert len(mc.paths_summary) == 7
    assert 0.0 <= mc.mc_prob_up <= 1.0
    for day in mc.paths_summary:
        assert day["lower_95"] <= day["p10"] <= day["p25"] <= day["median"] <= day["p75"] <= day["p90"] <= day["upper_95"]


def test_arima_and_garch_outputs_and_fallback():
    df = make_synthetic_ohlcv(n_days=250, seed=202)
    arima = run_arima_forecast(df["Close"], days=7)
    assert len(arima.forecast_mean) == 7
    assert all(np.isfinite(arima.forecast_mean))

    vol, used_fb = estimate_garch_volatility(df["Close"].pct_change())
    assert np.isfinite(vol) and vol > 0.0

    # Short series triggers graceful fallback without crashing
    short_vol, short_fb = estimate_garch_volatility(df["Close"].pct_change().iloc[:15])
    assert short_fb is True
    assert np.isfinite(short_vol) and short_vol > 0.0


def test_stacking_timeseriessplit_no_leakage_and_probabilities():
    df = make_synthetic_ohlcv(n_days=400, seed=303)
    X_train, y_train, X_latest, enriched = prepare_training_and_inference_frames(df)

    # Verify TimeSeriesSplit strictly preserves chronological ordering
    tscv = TimeSeriesSplit(n_splits=5)
    for train_idx, val_idx in tscv.split(X_train):
        assert int(np.max(train_idx)) < int(np.min(val_idx))
        assert X_train.index[train_idx].max() < X_train.index[val_idx].min()

    stochastic = run_stochastic_suite(df, days=7, n_simulations=2000, seed=42)
    result = train_and_predict_stacking(
        X_train=X_train,
        y_train=y_train,
        X_latest=X_latest,
        enriched_df=enriched,
        stochastic=stochastic,
    )

    assert np.isclose(result.prob_up + result.prob_down, 1.0, atol=1e-6)
    assert result.verdict in {
        PredictionVerdict.LIKELY_UP,
        PredictionVerdict.LIKELY_DOWN,
        PredictionVerdict.NEUTRAL,
    }
    assert 0.0 <= result.walk_forward_accuracy <= 100.0
    assert len(result.math_drivers) >= 5
    assert set(result.learned_meta_weights.keys()) == {
        "logistic_regression",
        "random_forest",
        "xgboost",
    }

    current_price = float(df["Close"].iloc[-1])
    risk = compute_risk_levels(
        current_price=current_price,
        enriched_df=enriched,
        forecast_cone=stochastic.forecast_cone,
        garch_daily_vol=stochastic.garch_daily_vol,
        verdict=result.verdict,
    )
    assert risk.risk_reward_ratio > 0.0
    if result.verdict == PredictionVerdict.LIKELY_DOWN:
        assert risk.target_price < risk.entry_price < risk.stop_loss_price
    else:
        assert risk.stop_loss_price < risk.entry_price < risk.target_price
