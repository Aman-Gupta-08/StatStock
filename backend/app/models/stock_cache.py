from datetime import datetime, timezone
from typing import Any, Dict, List

from sqlalchemy import DateTime, JSON, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class StockCache(Base):
    """Cached historical OHLCV and fundamental metrics fetched via yfinance."""

    __tablename__ = "stock_cache"

    ticker: Mapped[str] = mapped_column(String(32), primary_key=True)
    exchange: Mapped[str] = mapped_column(String(32), nullable=False, default="")
    company_name: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    currency: Mapped[str] = mapped_column(String(12), nullable=False, default="USD")
    ohlcv_json: Mapped[List[Dict[str, Any]]] = mapped_column(JSON, nullable=False, default=list)
    fundamentals_json: Mapped[Dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)
    last_fetched_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utcnow
    )
