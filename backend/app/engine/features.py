from typing import List, Tuple

import numpy as np
import pandas as pd

FEATURE_COLUMNS: List[str] = [
    "pct_return_1d",
    "log_return_1d",
    "lag_return_1d",
    "lag_return_2d",
    "lag_return_3d",
    "lag_return_5d",
    "lag_return_10d",
    "roll_mean_20d",
    "roll_vol_20d",
    "return_zscore_20d",
    "price_deriv_1",
    "price_deriv_1_pct",
    "price_deriv_2",
    "price_deriv_2_pct",
    "ols_slope_30d",
    "ols_r2_30d",
    "price_to_sma_20",
    "price_to_sma_50",
    "price_to_sma_200",
    "price_to_ema_20",
    "price_to_ema_50",
    "price_to_ema_200",
    "rsi_14",
    "macd_line",
    "macd_signal",
    "macd_hist",
    "bb_pct_b",
    "bb_width",
    "atr_pct_14",
    "obv_pct_change_5d",
    "volume_zscore_20d",
]


def compute_log_returns(close: pd.Series) -> pd.Series:
    """Compute strictly causal daily logarithmic returns ln(P_t / P_{t-1})."""
    ratio = close / close.shift(1)
    return np.log(ratio.where(ratio > 0))


def compute_rsi(close: pd.Series, period: int = 14) -> pd.Series:
    """Compute bounded 14-day Relative Strength Index (0 to 100)."""
    delta = close.diff()
    gain = delta.clip(lower=0.0)
    loss = (-delta).clip(lower=0.0)

    avg_gain = gain.rolling(window=period, min_periods=period).mean()
    avg_loss = loss.rolling(window=period, min_periods=period).mean()

    rs = avg_gain / avg_loss.replace(0.0, np.nan)
    rsi = 100.0 - (100.0 / (1.0 + rs))
    # When avg_loss == 0 and avg_gain > 0 -> 100; when both == 0 -> 50
    both_zero = (avg_gain == 0.0) & (avg_loss == 0.0)
    only_loss_zero = (avg_loss == 0.0) & (avg_gain > 0.0)
    rsi = rsi.where(~only_loss_zero, 100.0)
    rsi = rsi.where(~both_zero, 50.0)
    return rsi.clip(lower=0.0, upper=100.0)


def compute_macd(
    close: pd.Series,
    fast_period: int = 12,
    slow_period: int = 26,
    signal_period: int = 9,
) -> Tuple[pd.Series, pd.Series, pd.Series]:
    """Compute MACD line, signal line, and histogram."""
    fast_ema = close.ewm(span=fast_period, adjust=False).mean()
    slow_ema = close.ewm(span=slow_period, adjust=False).mean()
    macd_line = fast_ema - slow_ema
    macd_signal = macd_line.ewm(span=signal_period, adjust=False).mean()
    macd_hist = macd_line - macd_signal
    return macd_line, macd_signal, macd_hist


def compute_bollinger_bands(
    close: pd.Series, period: int = 20, num_std: float = 2.0
) -> Tuple[pd.Series, pd.Series, pd.Series, pd.Series, pd.Series]:
    """Compute Bollinger mid, upper, lower, %B position, and bandwidth."""
    mid = close.rolling(window=period, min_periods=period).mean()
    std = close.rolling(window=period, min_periods=period).std()
    upper = mid + num_std * std
    lower = mid - num_std * std
    band_span = (upper - lower).replace(0.0, np.nan)
    pct_b = (close - lower) / band_span
    width = (upper - lower) / mid.replace(0.0, np.nan)
    return mid, upper, lower, pct_b.fillna(0.5), width.fillna(0.0)


def compute_atr(df: pd.DataFrame, period: int = 14) -> pd.Series:
    """Compute Average True Range (ATR)."""
    high = df["High"]
    low = df["Low"]
    prev_close = df["Close"].shift(1)
    tr1 = high - low
    tr2 = (high - prev_close).abs()
    tr3 = (low - prev_close).abs()
    true_range = pd.concat([tr1, tr2, tr3], axis=1).max(axis=1)
    return true_range.rolling(window=period, min_periods=period).mean()


def compute_obv(close: pd.Series, volume: pd.Series) -> pd.Series:
    """Vectorized On-Balance Volume (OBV)."""
    direction = np.sign(close.diff().fillna(0.0))
    return (direction * volume).cumsum()


def compute_rolling_ols(
    series: pd.Series, window: int = 30
) -> Tuple[pd.Series, pd.Series]:
    """Compute strictly causal rolling OLS slope and R-squared goodness-of-fit."""
    values = series.to_numpy(dtype=float)
    n = len(values)
    slopes = np.full(n, np.nan, dtype=float)
    r2s = np.full(n, np.nan, dtype=float)

    if n < window or window < 2:
        return (
            pd.Series(slopes, index=series.index),
            pd.Series(r2s, index=series.index),
        )

    x = np.arange(window, dtype=float)
    x_centered = x - x.mean()
    ss_x = float(np.dot(x_centered, x_centered))

    windows = np.lib.stride_tricks.sliding_window_view(values, window)
    y_means = windows.mean(axis=1, keepdims=True)
    y_centered = windows - y_means

    cov_xy = np.dot(y_centered, x_centered)
    ss_y = np.sum(y_centered ** 2, axis=1)

    valid_slope = cov_xy / ss_x
    with np.errstate(divide="ignore", invalid="ignore"):
        valid_r2 = np.where(ss_y > 1e-12, (cov_xy ** 2) / (ss_x * ss_y), 0.0)
    valid_r2 = np.clip(valid_r2, 0.0, 1.0)

    slopes[window - 1 :] = valid_slope
    r2s[window - 1 :] = valid_r2
    return (
        pd.Series(slopes, index=series.index),
        pd.Series(r2s, index=series.index),
    )


def build_feature_matrix(ohlcv_df: pd.DataFrame) -> pd.DataFrame:
    """Compute 100% of mathematical, calculus, and technical features without future leakage."""
    required = {"Open", "High", "Low", "Close", "Volume"}
    if not required.issubset(ohlcv_df.columns):
        missing = sorted(required - set(ohlcv_df.columns))
        raise ValueError(f"OHLCV DataFrame missing required columns: {missing}")

    df = ohlcv_df.copy().sort_index()
    close = df["Close"].astype(float)
    volume = df["Volume"].astype(float)

    # 1. Descriptive & Returns
    pct_ret = close.pct_change()
    log_ret = compute_log_returns(close)
    df["pct_return_1d"] = pct_ret
    df["log_return_1d"] = log_ret
    for lag in (1, 2, 3, 5, 10):
        df[f"lag_return_{lag}d"] = pct_ret.shift(lag)

    roll_mean_20 = pct_ret.rolling(window=20, min_periods=20).mean()
    roll_vol_20 = pct_ret.rolling(window=20, min_periods=20).std()
    df["roll_mean_20d"] = roll_mean_20
    df["roll_vol_20d"] = roll_vol_20
    df["return_zscore_20d"] = (
        (pct_ret - roll_mean_20) / roll_vol_20.replace(0.0, np.nan)
    ).fillna(0.0)

    # 2. Calculus & Trend Velocity (1st/2nd derivatives + rolling 30d OLS slope & R^2)
    deriv_1 = close.diff()
    deriv_2 = deriv_1.diff()
    prev_close = close.shift(1).replace(0.0, np.nan)
    df["price_deriv_1"] = deriv_1
    df["price_deriv_1_pct"] = deriv_1 / prev_close
    df["price_deriv_2"] = deriv_2
    df["price_deriv_2_pct"] = deriv_2 / prev_close

    ols_slope, ols_r2 = compute_rolling_ols(close, window=30)
    df["ols_slope_30d"] = ols_slope / close.replace(0.0, np.nan)
    df["ols_r2_30d"] = ols_r2

    # 3. Technical Momentum & Volatility Bands
    for window in (20, 50, 200):
        sma = close.rolling(window=window, min_periods=window).mean()
        ema = close.ewm(span=window, adjust=False).mean()
        df[f"sma_{window}"] = sma
        df[f"ema_{window}"] = ema
        df[f"price_to_sma_{window}"] = close / sma.replace(0.0, np.nan)
        df[f"price_to_ema_{window}"] = close / ema.replace(0.0, np.nan)

    df["rsi_14"] = compute_rsi(close, period=14)

    macd_line, macd_signal, macd_hist = compute_macd(close)
    df["macd_line"] = macd_line / close.replace(0.0, np.nan)
    df["macd_signal"] = macd_signal / close.replace(0.0, np.nan)
    df["macd_hist"] = macd_hist / close.replace(0.0, np.nan)

    bb_mid, bb_upper, bb_lower, bb_pct_b, bb_width = compute_bollinger_bands(close)
    df["bb_middle"] = bb_mid
    df["bb_upper"] = bb_upper
    df["bb_lower"] = bb_lower
    df["bb_pct_b"] = bb_pct_b
    df["bb_width"] = bb_width

    atr_14 = compute_atr(df, period=14)
    df["atr_14"] = atr_14
    df["atr_pct_14"] = atr_14 / close.replace(0.0, np.nan)

    obv = compute_obv(close, volume)
    df["obv"] = obv
    obv_base = obv.shift(5).abs().replace(0.0, np.nan)
    df["obv_pct_change_5d"] = ((obv - obv.shift(5)) / obv_base).fillna(0.0)

    vol_mean_20 = volume.rolling(window=20, min_periods=20).mean()
    vol_std_20 = volume.rolling(window=20, min_periods=20).std()
    df["volume_zscore_20d"] = (
        (volume - vol_mean_20) / vol_std_20.replace(0.0, np.nan)
    ).fillna(0.0)

    df = df.replace([np.inf, -np.inf], np.nan)
    return df


def prepare_training_and_inference_frames(
    ohlcv_df: pd.DataFrame,
) -> Tuple[pd.DataFrame, pd.Series, pd.DataFrame, pd.DataFrame]:
    """
    Separate labeled historical training folds from the latest live inference row t.
    Drops leading warmup NaNs strictly (no bfill look-ahead leakage).
    """
    enriched = build_feature_matrix(ohlcv_df)
    valid_features = enriched[FEATURE_COLUMNS].dropna()

    if len(valid_features) < 60:
        raise ValueError(
            f"Insufficient valid rows ({len(valid_features)}) after indicator warmup."
        )

    # Latest row t is reserved strictly for live prediction
    X_latest = valid_features.iloc[[-1]].copy()

    # Historical labeled rows [warmup : -1] where target_up = 1[Close_{t+1} > Close_t]
    next_close = enriched.loc[valid_features.index, "Close"].shift(-1)
    cur_close = enriched.loc[valid_features.index, "Close"]
    target_series = (next_close > cur_close).iloc[:-1].astype(int)

    X_train = valid_features.iloc[:-1].copy()
    y_train = target_series.loc[X_train.index]

    return X_train, y_train, X_latest, enriched
