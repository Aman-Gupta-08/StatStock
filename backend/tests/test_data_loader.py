from datetime import datetime, timedelta, timezone
import pandas as pd
import pytest

from app.engine import data_loader
from app.engine.data_loader import (
    TickerNotFoundError,
    flatten_ohlcv_dataframe,
    load_market_data,
)
from app.models.stock_cache import StockCache
from tests.conftest import make_synthetic_ohlcv


def test_flatten_ohlcv_handles_multiindex_and_tz():
    df = make_synthetic_ohlcv(n_days=30)
    df.index = df.index.tz_localize("UTC")
    df.columns = pd.MultiIndex.from_product([df.columns, ["AAPL"]])

    flattened = flatten_ohlcv_dataframe(df)
    assert list(flattened.columns) == ["Open", "High", "Low", "Close", "Volume"]
    assert flattened.index.tz is None
    assert len(flattened) == 30


def test_load_market_data_raises_on_empty_yfinance(monkeypatch, db_session):
    def fake_fetch(_ticker: str, period: str = "3y"):
        raise TickerNotFoundError("BADTICKER")

    monkeypatch.setattr(data_loader, "_fetch_from_yfinance", fake_fetch)

    with pytest.raises(TickerNotFoundError):
        load_market_data("BADTICKER", db=db_session)


def test_load_market_data_uses_postgres_cache_within_ttl(monkeypatch, db_session):
    synthetic_df = make_synthetic_ohlcv(n_days=220)
    fetch_calls = {"count": 0}

    def fake_fetch(ticker: str, period: str = "3y"):
        fetch_calls["count"] += 1
        return synthetic_df, {
            "shortName": "Reliance Industries",
            "currency": "INR",
            "exchange": "NSI",
            "trailingPE": 25.4,
        }

    monkeypatch.setattr(data_loader, "_fetch_from_yfinance", fake_fetch)

    first = load_market_data("RELIANCE.NS", db=db_session, ttl_hours=4)
    assert first.from_cache is False
    assert fetch_calls["count"] == 1
    assert first.currency == "INR"

    second = load_market_data("RELIANCE.NS", db=db_session, ttl_hours=4)
    assert second.from_cache is True
    assert fetch_calls["count"] == 1

    # Expire cache manually and verify refresh triggers
    cached_row = db_session.query(StockCache).filter(StockCache.ticker == "RELIANCE.NS").first()
    cached_row.last_fetched_at = datetime.now(timezone.utc) - timedelta(hours=5)
    db_session.commit()

    third = load_market_data("RELIANCE.NS", db=db_session, ttl_hours=4)
    assert third.from_cache is False
    assert fetch_calls["count"] == 2
