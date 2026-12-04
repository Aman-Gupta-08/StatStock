# TRD — Technical Requirements Document

## 1. Technical Goal
Deliver a fast, modular, mathematically sound full-stack web application separating the Next.js financial UI layer from the Python FastAPI quantitative computation layer and PostgreSQL database.

## 2. Recommended Stack
- **Frontend:** Next.js (App Router), TypeScript, Tailwind CSS, Lucide Icons
- **Charting:** TradingView Lightweight Charts (`lightweight-charts`)
- **Backend API:** Python 3.11+ with FastAPI and Uvicorn
- **Quantitative & ML Libraries:** `yfinance`, `pandas`, `numpy`, `scipy`, `statsmodels`, `arch` (GARCH), `scikit-learn`, `xgboost`
- **Database & Auth:** PostgreSQL (Supabase or local PostgreSQL with SQLAlchemy + Alembic)

## 3. System Requirements
- Versioned REST API under `/api/v1`
- Consistent JSON response envelope (`success`, `data`, `error`)
- Server-side Pydantic validation for all inputs and ticker symbols
- PostgreSQL caching layer for OHLCV data (TTL-based refresh) to prevent `yfinance` rate-limiting
- Strict `TimeSeriesSplit` walk-forward cross-validation for all ML base models and the `StackingClassifier` Meta-Learner
- ACID transactions for virtual wallet balances and paper trade P&L updates
- No hardcoded API keys or database credentials in source control

## 4. Reliability Requirements
- Explicit loading, empty, error, stale-data, and rate-limited UI states
- Graceful degradation if an optional data source (e.g., news headlines or GARCH convergence) fails on a specific ticker
- Never substitute random or fake stock prices when external market APIs fail

## 5. Security Requirements
- Password hashing (bcrypt/Argon2) and HTTP-only JWT/session cookies or Supabase Auth
- Ownership checks on paper trades, posts, and comments
- Input sanitization against SQL injection and XSS in community posts
- Rate limiting on `/api/v1/predict` to prevent CPU exhaustion from heavy Monte Carlo/Stacking runs

## 6. Performance Requirements
- Vectorized NumPy/Pandas computations for technical indicators and 2,000-path Monte Carlo simulations
- Cache trained model artifacts or prediction snapshots per ticker per trading day
- Lazy-load heavy chart components and paginate community feed queries

## 7. Testing Requirements
- Unit tests for mathematical formulas (returns, RSI, OLS slope, GBM drift/volatility, P&L math)
- Leakage tests verifying `TimeSeriesSplit` strictly respects chronological ordering
- API integration tests for prediction, wallet, paper trade, and community endpoints
- Frontend UI tests for chart rendering and P&L calculator state updates

## 8. Change Rule
Inspect existing modules and follow the documented API contract before adding new dependencies or altering database schemas.
