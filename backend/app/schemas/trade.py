from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, Field

from app.models.enums import TradeDirection, TradeStatus


class CreatePaperTradeRequest(BaseModel):
    ticker: str = Field(..., min_length=1, max_length=24)
    direction: TradeDirection
    investedAmount: float = Field(..., gt=0)
    predictionId: str = Field(..., min_length=1, max_length=36)


class PaperTradeResponse(BaseModel):
    tradeId: str
    userId: str
    predictionId: str
    ticker: str
    direction: TradeDirection
    quantity: float
    entryPrice: float
    targetPrice: float
    stopLossPrice: float
    exitPrice: Optional[float] = None
    investedAmount: float
    realizedPnl: Optional[float] = None
    status: TradeStatus
    openedAt: datetime
    closedAt: Optional[datetime] = None
    currentPrice: Optional[float] = None
    unrealizedPnl: Optional[float] = None
    unrealizedPnlPercent: Optional[float] = None
    currentValue: Optional[float] = None
    currency: Optional[str] = None


class PortfolioSummaryResponse(BaseModel):
    availableCash: float
    investedAmount: float
    openPositionsValue: float
    totalPortfolioValue: float
    realizedPnl: float
    unrealizedPnl: float
    winRate: float
    winningTrades: int
    totalClosedTrades: int
    currency: str


class TradesListResponse(BaseModel):
    trades: List[PaperTradeResponse]
    metrics: PortfolioSummaryResponse


class CloseTradeResponse(BaseModel):
    trade: PaperTradeResponse
    virtualBalance: float
