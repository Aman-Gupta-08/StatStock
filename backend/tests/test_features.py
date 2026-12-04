import numpy as np
import pandas as pd
import pytest
from scipy.stats import linregress

from app.engine.features import (
    FEATURE_COLUMNS,
    build_feature_matrix,
    compute_log_returns,
    compute_rolling_ols,
    compute_rsi,
    prepare_training_and_inference_frames,
)
from tests.conftest import make_synthetic_ohlcv


def test_log_returns_exact_math():
    prices = pd.Series([100.0, 110.0, 99.0])
    log_ret = compute_log_returns(prices)
    assert pd.isna(log_ret.iloc[0])
    assert np.isclose(log_ret.iloc[1], np.log(110.0 / 100.0))
    assert np.isclose(log_ret.iloc[2], np.log(99.0 / 110.0))


def test_rsi_bounds_monotonic_and_oscillating():
    up_only = pd.Series(np.linspace(100.0, 150.0, 40))
    rsi_up = compute_rsi(up_only, period=14).dropna()
    assert (rsi_up >= 0.0).all() and (rsi_up <= 100.0).all()
    assert np.isclose(rsi_up.iloc[-1], 100.0)

    down_only = pd.Series(np.linspace(150.0, 100.0, 40))
    rsi_down = compute_rsi(down_only, period=14).dropna()
    assert (rsi_down >= 0.0).all() and (rsi_down <= 100.0).all()
    assert np.isclose(rsi_down.iloc[-1], 0.0)


def test_rolling_ols_matches_scipy_linregress():
    # Exact linear trend y = 2.5 * t + 100
    t = np.arange(50, dtype=float)
    series = pd.Series(2.5 * t + 100.0)
    slopes, r2s = compute_rolling_ols(series, window=30)

    expected = linregress(np.arange(30, dtype=float), series.iloc[-30:].to_numpy())
    assert np.isclose(slopes.iloc[-1], expected.slope, atol=1e-10)
    assert np.isclose(r2s.iloc[-1], expected.rvalue ** 2, atol=1e-10)
    assert np.isclose(slopes.iloc[-1], 2.5, atol=1e-10)
    assert np.isclose(r2s.iloc[-1], 1.0, atol=1e-10)


def test_zero_future_row_leakage_in_features():
    df_base = make_synthetic_ohlcv(n_days=300, seed=7)
    df_mutated = df_base.copy()
    # Wildly perturb the last 10 days
    df_mutated.iloc[-10:, df_mutated.columns.get_loc("Close")] *= 5.0
    df_mutated.iloc[-10:, df_mutated.columns.get_loc("High")] *= 5.0
    df_mutated.iloc[-10:, df_mutated.columns.get_loc("Low")] *= 5.0
    df_mutated.iloc[-10:, df_mutated.columns.get_loc("Volume")] *= 10.0

    feat_base = build_feature_matrix(df_base)[FEATURE_COLUMNS]
    feat_mut = build_feature_matrix(df_mutated)[FEATURE_COLUMNS]

    cutoff = len(df_base) - 10
    pd.testing.assert_frame_equal(
        feat_base.iloc[:cutoff],
        feat_mut.iloc[:cutoff],
        check_exact=False,
        atol=1e-12,
    )


def test_prepare_training_and_inference_frames_separates_latest_row():
    df = make_synthetic_ohlcv(n_days=320, seed=11)
    X_train, y_train, X_latest, enriched = prepare_training_and_inference_frames(df)

    assert len(X_latest) == 1
    assert X_latest.index[0] == df.index[-1]
    assert X_train.index.max() < X_latest.index[0]
    assert len(X_train) == len(y_train)
    assert set(y_train.unique()).issubset({0, 1})
    assert not X_train.isna().any().any()
    assert not X_latest.isna().any().any()
    assert len(enriched) == len(df)
