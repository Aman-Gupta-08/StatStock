from enum import Enum


class PredictionVerdict(str, Enum):
    LIKELY_UP = "LIKELY_UP"
    LIKELY_DOWN = "LIKELY_DOWN"
    NEUTRAL = "NEUTRAL"


class TradeDirection(str, Enum):
    LONG = "LONG"
    SHORT = "SHORT"


class TradeStatus(str, Enum):
    OPEN = "OPEN"
    CLOSED = "CLOSED"
    TARGET_HIT = "TARGET_HIT"
    STOPPED_OUT = "STOPPED_OUT"


class PostStance(str, Enum):
    BULLISH = "BULLISH"
    BEARISH = "BEARISH"
