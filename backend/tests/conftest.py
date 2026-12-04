from typing import Generator

from fastapi.testclient import TestClient
import numpy as np
import pandas as pd
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.database import get_db
from app.main import create_app
from app.models import Base


def make_synthetic_ohlcv(n_days: int = 360, seed: int = 42, drift: float = 0.0008) -> pd.DataFrame:
    """Create a deterministic realistic OHLCV DataFrame for offline unit/integration tests."""
    rng = np.random.default_rng(seed)
    dates = pd.bdate_range(end="2026-11-30", periods=n_days)
    returns = rng.normal(loc=drift, scale=0.015, size=n_days)
    close = 100.0 * np.exp(np.cumsum(returns))
    high = close * (1.0 + rng.uniform(0.002, 0.02, size=n_days))
    low = close * (1.0 - rng.uniform(0.002, 0.02, size=n_days))
    open_p = close * (1.0 + rng.normal(0.0, 0.005, size=n_days))
    volume = rng.integers(500_000, 3_000_000, size=n_days).astype(float)
    return pd.DataFrame(
        {
            "Open": open_p,
            "High": np.maximum.reduce([high, open_p, close]),
            "Low": np.minimum.reduce([low, open_p, close]),
            "Close": close,
            "Volume": volume,
        },
        index=dates,
    )


@pytest.fixture()
def db_session() -> Generator[Session, None, None]:
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=engine)
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=engine)


@pytest.fixture()
def client(db_session: Session) -> Generator[TestClient, None, None]:
    app = create_app()

    def override_get_db() -> Generator[Session, None, None]:
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
