from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
import logging
import re
from typing import Any, Dict, List, Optional

import httpx
import pandas as pd
from sqlalchemy.orm import Session
import yfinance as yf

from app.core.config import get_settings
from app.models.stock_cache import StockCache

logger = logging.getLogger(__name__)

_TICKER_PATTERN = re.compile(r"^[A-Za-z0-9.\-^=]{1,24}$")
_YAHOO_SEARCH_URL = "https://query1.finance.yahoo.com/v1/finance/search"
_HTTP_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36"
}


class TickerNotFoundError(Exception):
    """Raised when a ticker symbol is invalid or has no market data."""

    def __init__(self, ticker: str, message: Optional[str] = None) -> None:
        self.ticker = ticker
        super().__init__(message or f"No market data found for ticker '{ticker}'.")


class MarketDataUnavailableError(Exception):
    """Raised when upstream market data provider fails or returns insufficient history."""

    def __init__(self, ticker: str, message: Optional[str] = None) -> None:
        self.ticker = ticker
        super().__init__(
            message or f"Market data is temporarily unavailable for '{ticker}'."
        )


@dataclass
class MarketDataBundle:
    ticker: str
    exchange: str
    company_name: str
    currency: str
    ohlcv_df: pd.DataFrame
    ohlcv_records: List[Dict[str, Any]]
    fundamentals: Dict[str, Any]
    last_fetched_at: datetime
    from_cache: bool


def normalize_ticker(ticker: str) -> str:
    cleaned = ticker.strip().upper()
    if not cleaned or not _TICKER_PATTERN.match(cleaned):
        raise TickerNotFoundError(ticker, f"Invalid ticker symbol '{ticker}'.")
    return cleaned


def infer_currency_and_exchange(ticker: str, info: Dict[str, Any]) -> tuple[str, str]:
    currency = info.get("currency")
    exchange = info.get("exchange") or info.get("fullExchangeName") or ""
    if not currency:
        if ticker.endswith(".NS") or ticker.endswith(".BO"):
            currency = "INR"
        else:
            currency = "USD"
    if not exchange:
        if ticker.endswith(".NS"):
            exchange = "NSE"
        elif ticker.endswith(".BO"):
            exchange = "BSE"
        else:
            exchange = "NASDAQ/NYSE"
    return str(currency), str(exchange)


def flatten_ohlcv_dataframe(df: pd.DataFrame) -> pd.DataFrame:
    """Normalize yfinance DataFrame: flatten MultiIndex columns, drop timezone, keep OHLCV."""
    if df is None or df.empty:
        return pd.DataFrame()

    normalized = df.copy()
    if isinstance(normalized.columns, pd.MultiIndex):
        normalized.columns = normalized.columns.get_level_values(0)

    # Deduplicate if MultiIndex flattening created duplicate column names
    normalized = normalized.loc[:, ~normalized.columns.duplicated()]

    required = ["Open", "High", "Low", "Close", "Volume"]
    missing = [col for col in required if col not in normalized.columns]
    if missing:
        return pd.DataFrame()

    normalized = normalized[required].copy()
    normalized.index = pd.to_datetime(normalized.index)
    if getattr(normalized.index, "tz", None) is not None:
        normalized.index = normalized.index.tz_localize(None)

    for col in required:
        normalized[col] = pd.to_numeric(normalized[col], errors="coerce")

    normalized = normalized.dropna(subset=["Open", "High", "Low", "Close", "Volume"])
    normalized = normalized[normalized["Close"] > 0]
    normalized = normalized.sort_index()
    return normalized


def dataframe_to_ohlcv_records(df: pd.DataFrame) -> List[Dict[str, Any]]:
    records: List[Dict[str, Any]] = []
    for idx, row in df.iterrows():
        time_str = idx.strftime("%Y-%m-%d") if hasattr(idx, "strftime") else str(idx)[:10]
        records.append(
            {
                "time": time_str,
                "open": round(float(row["Open"]), 4),
                "high": round(float(row["High"]), 4),
                "low": round(float(row["Low"]), 4),
                "close": round(float(row["Close"]), 4),
                "volume": int(max(0.0, float(row["Volume"]))),
            }
        )
    return records


def ohlcv_records_to_dataframe(records: List[Dict[str, Any]]) -> pd.DataFrame:
    if not records:
        return pd.DataFrame()
    df = pd.DataFrame(records)
    df["time"] = pd.to_datetime(df["time"])
    df = df.set_index("time").sort_index()
    df = df.rename(
        columns={
            "open": "Open",
            "high": "High",
            "low": "Low",
            "close": "Close",
            "volume": "Volume",
        }
    )
    return df[["Open", "High", "Low", "Close", "Volume"]].astype(float)


def extract_fundamentals(ticker: str, info: Dict[str, Any]) -> Dict[str, Any]:
    currency, exchange = infer_currency_and_exchange(ticker, info)
    return {
        "shortName": info.get("shortName") or info.get("longName") or ticker,
        "exchange": exchange,
        "currency": currency,
        "marketCap": info.get("marketCap"),
        "trailingPE": info.get("trailingPE"),
        "forwardPE": info.get("forwardPE"),
        "epsTrailingTwelveMonths": info.get("epsTrailingTwelveMonths")
        or info.get("trailingEps"),
        "debtToEquity": info.get("debtToEquity"),
        "fiftyTwoWeekHigh": info.get("fiftyTwoWeekHigh"),
        "fiftyTwoWeekLow": info.get("fiftyTwoWeekLow"),
    }


def _is_cache_fresh(last_fetched_at: Optional[datetime], ttl_hours: int) -> bool:
    if last_fetched_at is None:
        return False
    ts = (
        last_fetched_at.replace(tzinfo=timezone.utc)
        if last_fetched_at.tzinfo is None
        else last_fetched_at.astimezone(timezone.utc)
    )
    return (datetime.now(timezone.utc) - ts) < timedelta(hours=ttl_hours)


def _fetch_from_yfinance(ticker: str, period: str = "3y") -> tuple[pd.DataFrame, Dict[str, Any]]:
    try:
        yf_ticker = yf.Ticker(ticker)
        hist = yf_ticker.history(period=period, interval="1d", auto_adjust=True)
        df = flatten_ohlcv_dataframe(hist)
        if df.empty:
            downloaded = yf.download(
                ticker,
                period=period,
                interval="1d",
                auto_adjust=True,
                progress=False,
                threads=False,
            )
            df = flatten_ohlcv_dataframe(downloaded)
    except Exception as exc:
        logger.warning("yfinance history fetch failed for %s: %s", ticker, exc)
        raise MarketDataUnavailableError(
            ticker, f"Unable to fetch historical prices for '{ticker}' from Yahoo Finance."
        ) from exc

    if df.empty:
        raise TickerNotFoundError(
            ticker, f"Ticker '{ticker}' returned no historical OHLCV data."
        )

    info: Dict[str, Any] = {}
    try:
        raw_info = yf_ticker.info
        if isinstance(raw_info, dict):
            info = raw_info
    except Exception as exc:
        logger.info("yfinance info unavailable for %s (continuing with OHLCV): %s", ticker, exc)

    return df, info


def load_market_data(
    ticker: str,
    db: Optional[Session] = None,
    ttl_hours: Optional[int] = None,
    min_rows: int = 120,
    period: str = "3y",
) -> MarketDataBundle:
    """Load 3+ years of OHLCV + fundamentals via PostgreSQL cache or yfinance."""
    normalized = normalize_ticker(ticker)
    effective_ttl = (
        ttl_hours if ttl_hours is not None else get_settings().STOCK_CACHE_TTL_HOURS
    )

    if db is not None:
        cached = (
            db.query(StockCache).filter(StockCache.ticker == normalized).first()
        )
        if cached and _is_cache_fresh(cached.last_fetched_at, effective_ttl):
            cached_df = ohlcv_records_to_dataframe(cached.ohlcv_json)
            if len(cached_df) >= min_rows:
                fetched_at = (
                    cached.last_fetched_at.replace(tzinfo=timezone.utc)
                    if cached.last_fetched_at.tzinfo is None
                    else cached.last_fetched_at.astimezone(timezone.utc)
                )
                return MarketDataBundle(
                    ticker=normalized,
                    exchange=cached.exchange,
                    company_name=cached.company_name,
                    currency=cached.currency,
                    ohlcv_df=cached_df,
                    ohlcv_records=cached.ohlcv_json,
                    fundamentals=cached.fundamentals_json or {},
                    last_fetched_at=fetched_at,
                    from_cache=True,
                )

    df, info = _fetch_from_yfinance(normalized, period=period)
    if len(df) < min_rows:
        raise MarketDataUnavailableError(
            normalized,
            f"Insufficient historical bars ({len(df)}) for '{normalized}'. At least {min_rows} trading days are required.",
        )

    fundamentals = extract_fundamentals(normalized, info)
    records = dataframe_to_ohlcv_records(df)
    now_utc = datetime.now(timezone.utc)
    company_name = str(fundamentals.get("shortName") or normalized)
    currency = str(fundamentals.get("currency") or "USD")
    exchange = str(fundamentals.get("exchange") or "")

    if db is not None:
        cached = (
            db.query(StockCache).filter(StockCache.ticker == normalized).first()
        )
        if cached is None:
            cached = StockCache(
                ticker=normalized,
                exchange=exchange,
                company_name=company_name,
                currency=currency,
                ohlcv_json=records,
                fundamentals_json=fundamentals,
                last_fetched_at=now_utc,
            )
            db.add(cached)
        else:
            cached.exchange = exchange
            cached.company_name = company_name
            cached.currency = currency
            cached.ohlcv_json = records
            cached.fundamentals_json = fundamentals
            cached.last_fetched_at = now_utc
        db.commit()

    return MarketDataBundle(
        ticker=normalized,
        exchange=exchange,
        company_name=company_name,
        currency=currency,
        ohlcv_df=df,
        ohlcv_records=records,
        fundamentals=fundamentals,
        last_fetched_at=now_utc,
        from_cache=False,
    )


def get_latest_price(ticker: str, db: Optional[Session] = None) -> float:
    """Return latest real market price for trade open/close/unrealized P&L."""
    normalized = normalize_ticker(ticker)

    # Check very recent cache (15 min) first to avoid spamming yfinance on portfolio page
    if db is not None:
        cached = (
            db.query(StockCache).filter(StockCache.ticker == normalized).first()
        )
        if cached and cached.ohlcv_json and cached.last_fetched_at is not None:
            ts = (
                cached.last_fetched_at.replace(tzinfo=timezone.utc)
                if cached.last_fetched_at.tzinfo is None
                else cached.last_fetched_at.astimezone(timezone.utc)
            )
            if (datetime.now(timezone.utc) - ts) < timedelta(minutes=15):
                return float(cached.ohlcv_json[-1]["close"])

    df, _ = _fetch_from_yfinance(normalized, period="5d")
    return float(df["Close"].iloc[-1])


def search_tickers(query: str, db: Optional[Session] = None) -> List[Dict[str, str]]:
    """Search supported US and NSE/BSE equity tickers via Yahoo Finance search API."""
    cleaned = query.strip()
    if not cleaned:
        return []

    results: List[Dict[str, str]] = []
    try:
        params = {
            "q": cleaned,
            "quotesCount": 10,
            "newsCount": 0,
            "listsCount": 0,
            "enableFuzzyQuery": True,
        }
        with httpx.Client(timeout=5.0, headers=_HTTP_HEADERS) as client:
            resp = client.get(_YAHOO_SEARCH_URL, params=params)
            resp.raise_for_status()
            quotes = resp.json().get("quotes", [])

        for item in quotes:
            if item.get("quoteType") not in {"EQUITY", "ETF", "INDEX"}:
                continue
            symbol = str(item.get("symbol") or "").strip().upper()
            if not symbol:
                continue
            currency, exchange = infer_currency_and_exchange(symbol, item)
            results.append(
                {
                    "ticker": symbol,
                    "companyName": str(
                        item.get("longname") or item.get("shortname") or symbol
                    ),
                    "exchange": exchange,
                    "currency": currency,
                }
            )
    except Exception as exc:
        logger.info("Yahoo search fallback for '%s': %s", cleaned, exc)

    if not results and db is not None:
        like_expr = f"%{cleaned.upper()}%"
        rows = (
            db.query(StockCache)
            .filter(
                (StockCache.ticker.ilike(like_expr))
                | (StockCache.company_name.ilike(like_expr))
            )
            .limit(10)
            .all()
        )
        for row in rows:
            results.append(
                {
                    "ticker": row.ticker,
                    "companyName": row.company_name or row.ticker,
                    "exchange": row.exchange or "",
                    "currency": row.currency or "USD",
                }
            )

    return results
