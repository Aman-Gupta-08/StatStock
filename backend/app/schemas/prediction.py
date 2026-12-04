from datetime import datetime
from typing import List, Literal, Optional, Union

from pydantic import BaseModel, Field

from app.models.enums import PredictionVerdict


class PredictRequest(BaseModel):
    ticker: str = Field(..., min_length=1, max_length=24)


class StockSearchItemOut(BaseModel):
    ticker: str
    companyName: str
    exchange: str
    currency: str


class OhlcvCandleOut(BaseModel):
    time: str
    open: float
    high: float
    low: float
    close: float
    volume: int


class ForecastConePointOut(BaseModel):
    date: str
    p10: float
    p25: float
    p50: float
    p75: float
    p90: float
    lower_95: Optional[float] = None
    median: Optional[float] = None
    upper_95: Optional[float] = None
    arimaForecast: Optional[float] = None


class MathDriverOut(BaseModel):
    name: str
    value: Union[float, str]
    impact: Literal["BULLISH", "BEARISH", "NEUTRAL"]
    explanation: str


class PredictionSnapshotOut(BaseModel):
    predictionId: str
    ticker: str
    currentPrice: float
    probUp: float
    probDown: float
    verdict: PredictionVerdict
    entryPrice: float
    targetPrice: float
    stopLossPrice: float
    riskRewardRatio: float
    walkForwardAccuracy: float
    forecastConeJson: List[ForecastConePointOut]
    mathDriversJson: List[MathDriverOut]
    createdAt: datetime
    currency: Optional[str] = None
    companyName: Optional[str] = None
    ohlcv: Optional[List[OhlcvCandleOut]] = None
    lastFetchedAt: Optional[datetime] = None
