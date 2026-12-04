import uuid
from datetime import datetime, timezone
from decimal import Decimal
from typing import Any, Dict, List

from sqlalchemy import DateTime, Enum as SAEnum, Float, JSON, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.enums import PredictionVerdict


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class PredictionSnapshot(Base):
    """Immutable quantitative prediction snapshot linked to paper trades and posts."""

    __tablename__ = "prediction_snapshots"

    prediction_id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    ticker: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    current_price: Mapped[Decimal] = mapped_column(Numeric(14, 4), nullable=False)
    prob_up: Mapped[float] = mapped_column(Float, nullable=False)
    prob_down: Mapped[float] = mapped_column(Float, nullable=False)
    verdict: Mapped[PredictionVerdict] = mapped_column(
        SAEnum(PredictionVerdict, name="prediction_verdict_enum"), nullable=False
    )
    entry_price: Mapped[Decimal] = mapped_column(Numeric(14, 4), nullable=False)
    target_price: Mapped[Decimal] = mapped_column(Numeric(14, 4), nullable=False)
    stop_loss_price: Mapped[Decimal] = mapped_column(Numeric(14, 4), nullable=False)
    risk_reward_ratio: Mapped[float] = mapped_column(Float, nullable=False)
    walk_forward_accuracy: Mapped[float] = mapped_column(Float, nullable=False)
    forecast_cone_json: Mapped[List[Dict[str, Any]]] = mapped_column(
        JSON, nullable=False, default=list
    )
    math_drivers_json: Mapped[List[Dict[str, Any]]] = mapped_column(
        JSON, nullable=False, default=list
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utcnow
    )

    trades = relationship("PaperTrade", back_populates="prediction")
    posts = relationship("Post", back_populates="prediction")
