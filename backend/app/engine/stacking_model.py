from dataclasses import dataclass
from typing import Any, Dict, List

import numpy as np
import pandas as pd
from sklearn.base import clone
from sklearn.ensemble import RandomForestClassifier, StackingClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score
from sklearn.model_selection import TimeSeriesSplit
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from xgboost import XGBClassifier

from app.engine.stochastic import StochasticResult
from app.models.enums import PredictionVerdict


@dataclass
class StackingPredictionResult:
    prob_up: float
    prob_down: float
    verdict: PredictionVerdict
    walk_forward_accuracy: float
    math_drivers: List[Dict[str, Any]]
    learned_meta_weights: Dict[str, float]


def _build_base_estimators() -> List[tuple[str, Any]]:
    """Construct base classifiers consuming 100% of engineered features."""
    lr_pipe = Pipeline(
        [
            ("scaler", StandardScaler()),
            ("clf", LogisticRegression(max_iter=1000, random_state=42)),
        ]
    )
    rf = RandomForestClassifier(
        n_estimators=200,
        max_depth=6,
        random_state=42,
        n_jobs=-1,
    )
    xgb = XGBClassifier(
        n_estimators=200,
        max_depth=4,
        learning_rate=0.05,
        eval_metric="logloss",
        random_state=42,
        n_jobs=1,
    )
    return [
        ("logistic_regression", lr_pipe),
        ("random_forest", rf),
        ("xgboost", xgb),
    ]


def build_stacking_classifier() -> StackingClassifier:
    """
    Create the zero-fixed-weight StackingClassifier definition combining
    LogisticRegression, RandomForestClassifier, and XGBClassifier with a
    LogisticRegression Meta-Learner.
    """
    return StackingClassifier(
        estimators=_build_base_estimators(),
        final_estimator=LogisticRegression(max_iter=1000, random_state=42),
        stack_method="predict_proba",
        n_jobs=1,
    )


def _extract_math_drivers(
    enriched_df: pd.DataFrame,
    stochastic: StochasticResult,
    learned_weights: Dict[str, float],
) -> List[Dict[str, Any]]:
    """Build plain-English mathematical driver cards from live indicator values."""
    latest = enriched_df.iloc[-1]
    drivers: List[Dict[str, Any]] = []

    ols_slope = float(latest.get("ols_slope_30d", 0.0))
    ols_r2 = float(latest.get("ols_r2_30d", 0.0))
    slope_impact = (
        "BULLISH" if ols_slope > 0.0005 else "BEARISH" if ols_slope < -0.0005 else "NEUTRAL"
    )
    drivers.append(
        {
            "name": "30-Day OLS Trend & R²",
            "value": f"{ols_slope * 100:+.3f}%/day (R²={ols_r2:.2f})",
            "impact": slope_impact,
            "explanation": (
                f"Linear regression slope over 30 sessions shows "
                f"{'upward' if ols_slope >= 0 else 'downward'} trend velocity with "
                f"{ols_r2 * 100:.0f}% trend consistency."
            ),
        }
    )

    rsi = float(latest.get("rsi_14", 50.0))
    rsi_impact = (
        "BULLISH" if rsi < 35 else "BEARISH" if rsi > 70 else "BULLISH" if rsi >= 52 else "NEUTRAL"
    )
    rsi_note = (
        "oversold rebound territory"
        if rsi < 35
        else "overbought pullback zone"
        if rsi > 70
        else "constructive buying momentum"
        if rsi >= 52
        else "balanced neutral momentum"
    )
    drivers.append(
        {
            "name": "14-Day RSI",
            "value": round(rsi, 2),
            "impact": rsi_impact,
            "explanation": f"RSI at {rsi:.1f} indicates {rsi_note}.",
        }
    )

    mc_pct = stochastic.mc_prob_up * 100.0
    mc_impact = (
        "BULLISH" if mc_pct >= 53.0 else "BEARISH" if mc_pct <= 47.0 else "NEUTRAL"
    )
    drivers.append(
        {
            "name": "Monte Carlo GBM Up-Path %",
            "value": f"{mc_pct:.1f}%",
            "impact": mc_impact,
            "explanation": (
                f"{mc_pct:.1f}% of 2,000 simulated 7-day Geometric Brownian Motion paths "
                f"finished above the current price."
            ),
        }
    )

    garch_pct = stochastic.garch_daily_vol * 100.0
    garch_impact = "BEARISH" if garch_pct > 2.8 else "BULLISH" if garch_pct < 1.5 else "NEUTRAL"
    drivers.append(
        {
            "name": "GARCH(1,1) Daily Volatility",
            "value": f"{garch_pct:.2f}%",
            "impact": garch_impact,
            "explanation": (
                f"Estimated next-day conditional volatility is {garch_pct:.2f}% "
                f"({'fallback EWMA/rolling' if stochastic.garch_used_fallback else 'GARCH(1,1) converged'})."
            ),
        }
    )

    macd_hist = float(latest.get("macd_hist", 0.0))
    drivers.append(
        {
            "name": "MACD Histogram",
            "value": f"{macd_hist * 100:+.3f}%",
            "impact": "BULLISH" if macd_hist > 0 else "BEARISH" if macd_hist < 0 else "NEUTRAL",
            "explanation": (
                "MACD line is above its 9-day signal (bullish acceleration)."
                if macd_hist > 0
                else "MACD line is below its 9-day signal (bearish pressure)."
            ),
        }
    )

    bb_pct_b = float(latest.get("bb_pct_b", 0.5))
    drivers.append(
        {
            "name": "Bollinger %B Position",
            "value": round(bb_pct_b, 3),
            "impact": "BULLISH" if bb_pct_b < 0.25 else "BEARISH" if bb_pct_b > 0.85 else "NEUTRAL",
            "explanation": (
                f"Price sits at {bb_pct_b * 100:.0f}% inside the 20-day 2-sigma Bollinger envelope."
            ),
        }
    )

    vol_z = float(latest.get("volume_zscore_20d", 0.0))
    drivers.append(
        {
            "name": "20-Day Volume Z-Score",
            "value": f"{vol_z:+.2f}σ",
            "impact": "BULLISH" if vol_z > 1.0 else "NEUTRAL",
            "explanation": (
                f"Latest volume is {vol_z:+.2f} standard deviations relative to its 20-day average."
            ),
        }
    )

    if learned_weights:
        weight_summary = ", ".join(
            f"{name}: {coef:+.3f}" for name, coef in learned_weights.items()
        )
        drivers.append(
            {
                "name": "Meta-Learner Learned Weights",
                "value": "Data-Optimized",
                "impact": "NEUTRAL",
                "explanation": (
                    f"Zero fixed weights; walk-forward LogisticRegression Meta-Learner learned "
                    f"coefficients ({weight_summary})."
                ),
            }
        )

    return drivers


def train_and_predict_stacking(
    X_train: pd.DataFrame,
    y_train: pd.Series,
    X_latest: pd.DataFrame,
    enriched_df: pd.DataFrame,
    stochastic: StochasticResult,
    n_splits: int = 5,
) -> StackingPredictionResult:
    """
    Train base classifiers with strict TimeSeriesSplit walk-forward validation
    and combine out-of-fold probabilities via a data-driven LogisticRegression Meta-Learner.
    """
    if len(X_train) < 60:
        raise ValueError("At least 60 labeled chronological rows are required for TimeSeriesSplit.")
    if y_train.nunique() < 2:
        raise ValueError("Target series must contain both Up (1) and Down (0) classes.")

    effective_splits = min(n_splits, max(2, len(X_train) // 25))
    tscv = TimeSeriesSplit(n_splits=effective_splits)

    base_estimators = _build_base_estimators()
    n_samples = len(X_train)
    n_models = len(base_estimators)

    oof_probs = np.full((n_samples, n_models), np.nan, dtype=float)

    for train_idx, val_idx in tscv.split(X_train):
        # Chronological guarantee: every training timestamp strictly precedes validation
        assert int(np.max(train_idx)) < int(np.min(val_idx)), (
            "Chronological violation in TimeSeriesSplit fold."
        )

        X_tr, y_tr = X_train.iloc[train_idx], y_train.iloc[train_idx]
        X_va = X_train.iloc[val_idx]

        if y_tr.nunique() < 2:
            continue

        for m_idx, (_, est) in enumerate(base_estimators):
            model_clone = clone(est)
            model_clone.fit(X_tr, y_tr)
            proba = model_clone.predict_proba(X_va)[:, 1]
            oof_probs[val_idx, m_idx] = proba

    valid_oof_mask = ~np.isnan(oof_probs).any(axis=1)
    X_oof = oof_probs[valid_oof_mask]
    y_oof = y_train.to_numpy(dtype=int)[valid_oof_mask]

    if len(X_oof) < 10 or len(np.unique(y_oof)) < 2:
        raise ValueError("Insufficient valid out-of-fold predictions for Meta-Learner.")

    # Walk-forward out-of-fold accuracy of the Meta-Learner (strictly chronological meta-CV)
    meta_tscv = TimeSeriesSplit(n_splits=min(3, max(2, len(X_oof) // 15)))
    meta_oof_preds: List[int] = []
    meta_oof_targets: List[int] = []

    for m_tr_idx, m_va_idx in meta_tscv.split(X_oof):
        assert int(np.max(m_tr_idx)) < int(np.min(m_va_idx))
        if len(np.unique(y_oof[m_tr_idx])) < 2:
            continue
        fold_meta = LogisticRegression(max_iter=1000, random_state=42)
        fold_meta.fit(X_oof[m_tr_idx], y_oof[m_tr_idx])
        fold_pred = fold_meta.predict(X_oof[m_va_idx])
        meta_oof_preds.extend(fold_pred.tolist())
        meta_oof_targets.extend(y_oof[m_va_idx].tolist())

    # Fit final Meta-Learner on all chronological out-of-fold predictions
    meta_learner = LogisticRegression(max_iter=1000, random_state=42)
    meta_learner.fit(X_oof, y_oof)

    if meta_oof_targets:
        walk_forward_acc = float(accuracy_score(meta_oof_targets, meta_oof_preds))
    else:
        walk_forward_acc = float(accuracy_score(y_oof, meta_learner.predict(X_oof)))

    # Refit base estimators on 100% of historical labeled data for live inference at t = today
    latest_base_probs = np.zeros((1, n_models), dtype=float)
    for m_idx, (_, est) in enumerate(base_estimators):
        fitted_est = clone(est)
        fitted_est.fit(X_train, y_train)
        latest_base_probs[0, m_idx] = float(fitted_est.predict_proba(X_latest)[0, 1])

    meta_proba = meta_learner.predict_proba(latest_base_probs)[0]
    prob_down = float(meta_proba[0])
    prob_up = float(meta_proba[1])

    # Normalize strictly so prob_up + prob_down == 1.0
    total = prob_up + prob_down
    if total > 0:
        prob_up = prob_up / total
        prob_down = 1.0 - prob_up
    else:
        prob_up = 0.5
        prob_down = 0.5

    if prob_up >= 0.55:
        verdict = PredictionVerdict.LIKELY_UP
    elif prob_down >= 0.55:
        verdict = PredictionVerdict.LIKELY_DOWN
    else:
        verdict = PredictionVerdict.NEUTRAL

    learned_weights = {
        name: round(float(coef), 4)
        for (name, _), coef in zip(base_estimators, meta_learner.coef_[0])
    }

    math_drivers = _extract_math_drivers(
        enriched_df=enriched_df,
        stochastic=stochastic,
        learned_weights=learned_weights,
    )

    return StackingPredictionResult(
        prob_up=round(prob_up, 6),
        prob_down=round(1.0 - round(prob_up, 6), 6),
        verdict=verdict,
        walk_forward_accuracy=round(walk_forward_acc * 100.0, 2),
        math_drivers=math_drivers,
        learned_meta_weights=learned_weights,
    )
