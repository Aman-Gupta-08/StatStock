import uuid
from datetime import datetime, timezone
from decimal import Decimal
from typing import Optional

from sqlalchemy import DateTime, Enum as SAEnum, ForeignKey, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.enums import TradeDirection, TradeStatus


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class PaperTrade(Base):
    """Simulated Long/Short paper trade with Numeric(14, 4) financial precision."""

    __tablename__ = "paper_trades"

    trade_id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.user_id", ondelete="CASCADE"), nullable=False, index=True
    )
    prediction_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("prediction_snapshots.prediction_id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    ticker: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    direction: Mapped[TradeDirection] = mapped_column(
        SAEnum(TradeDirection, name="trade_direction_enum"), nullable=False
    )
    quantity: Mapped[Decimal] = mapped_column(Numeric(14, 4), nullable=False)
    entry_price: Mapped[Decimal] = mapped_column(Numeric(14, 4), nullable=False)
    target_price: Mapped[Decimal] = mapped_column(Numeric(14, 4), nullable=False)
    stop_loss_price: Mapped[Decimal] = mapped_column(Numeric(14, 4), nullable=False)
    exit_price: Mapped[Optional[Decimal]] = mapped_column(Numeric(14, 4), nullable=True)
    invested_amount: Mapped[Decimal] = mapped_column(Numeric(14, 4), nullable=False)
    realized_pnl: Mapped[Optional[Decimal]] = mapped_column(Numeric(14, 4), nullable=True)
    status: Mapped[TradeStatus] = mapped_column(
        SAEnum(TradeStatus, name="trade_status_enum"),
        nullable=False,
        default=TradeStatus.OPEN,
        index=True,
    )
    opened_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utcnow
    )
    closed_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    user = relationship("User", back_populates="trades")
    prediction = relationship("PredictionSnapshot", back_populates="trades")
