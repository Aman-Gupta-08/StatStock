from dataclasses import dataclass
from typing import Any, Dict, List

import pandas as pd

from app.models.enums import PredictionVerdict


@dataclass
class RiskLevelsResult:
    entry_price: float
    target_price: float
    stop_loss_price: float
    risk_reward_ratio: float


def compute_risk_levels(
    current_price: float,
    enriched_df: pd.DataFrame,
    forecast_cone: List[Dict[str, Any]],
    garch_daily_vol: float,
    verdict: PredictionVerdict,
) -> RiskLevelsResult:
    """
    Compute Entry, Target (Take-Profit), Stop-Loss, and Risk-to-Reward ratio
    from ATR/GARCH volatility, Bollinger Bands, and the 7-day forecast bounds.
    """
    if current_price <= 0:
        raise ValueError("current_price must be positive.")

    latest = enriched_df.iloc[-1]
    atr_val = float(latest.get("atr_14", current_price * 0.02))
    if not pd.notna(atr_val) or atr_val <= 0:
        atr_val = current_price * max(garch_daily_vol, 0.015)

    bb_upper = float(latest.get("bb_upper", current_price * 1.05))
    bb_lower = float(latest.get("bb_lower", current_price * 0.95))

    horizon_step = forecast_cone[-1] if forecast_cone else {}
    cone_upper = float(horizon_step.get("p75", current_price + 2.0 * atr_val))
    cone_lower = float(horizon_step.get("p25", current_price - 2.0 * atr_val))

    # 7-day volatility scale (~sqrt(7) * daily GARCH vol) bounded by ATR
    vol_move_7d = max(atr_val * 1.5, current_price * garch_daily_vol * (7.0 ** 0.5))
    risk_unit = max(atr_val * 1.25, current_price * max(garch_daily_vol, 0.008) * 1.5)
    reward_unit = max(vol_move_7d, risk_unit * 1.6)

    entry_price = float(current_price)

    if verdict == PredictionVerdict.LIKELY_DOWN:
        # Short bias: target below entry, stop-loss above entry
        raw_target = min(cone_lower, bb_lower) if cone_lower < entry_price else entry_price - reward_unit
        target_price = max(0.01, min(raw_target, entry_price - reward_unit * 0.8))
        raw_stop = max(bb_upper, entry_price + risk_unit)
        stop_loss_price = min(raw_stop, entry_price + risk_unit * 1.5)
    else:
        # Long / Neutral-bullish bias: target above entry, stop-loss below entry
        raw_target = max(cone_upper, bb_upper) if cone_upper > entry_price else entry_price + reward_unit
        target_price = max(raw_target, entry_price + reward_unit * 0.8)
        raw_stop = min(bb_lower, entry_price - risk_unit)
        stop_loss_price = max(0.01, max(raw_stop, entry_price - risk_unit * 1.5))

    reward = abs(target_price - entry_price)
    risk = abs(entry_price - stop_loss_price)
    if risk <= 1e-6:
        risk = max(entry_price * 0.01, 0.01)
        stop_loss_price = (
            entry_price + risk
            if verdict == PredictionVerdict.LIKELY_DOWN
            else max(0.01, entry_price - risk)
        )

    risk_reward_ratio = reward / risk

    return RiskLevelsResult(
        entry_price=round(entry_price, 4),
        target_price=round(target_price, 4),
        stop_loss_price=round(stop_loss_price, 4),
        risk_reward_ratio=round(float(risk_reward_ratio), 2),
    )
