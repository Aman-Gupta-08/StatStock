# PRD — Product Requirements Document

## 1. Product Vision
Empower retail investors and finance learners to make disciplined, statistically informed stock evaluations and share verifiable market theses backed by real mathematical modeling and transparent Profit & Loss (P&L) tracking.

## 2. Success Outcomes
- User can search US and Indian (NSE/BSE) stock tickers and view live/historical OHLCV graphs.
- User can run the full-capacity mathematical and statistical prediction engine to get calibrated `P(Up)` vs. `P(Down)` probabilities.
- User can view Entry Price, Target Price (Take-Profit), Stop-Loss Price, and Risk-to-Reward ratio.
- User can calculate potential profit and loss for any investment amount and log simulated paper trades.
- User can publish community analysis posts with embedded live prediction snapshots and track upvotes/comments.
- System prevents look-ahead bias using strict walk-forward time-series validation.

## 3. Personas

### Retail Trader / Quantitative Learner
Needs clear visual stock graphs, plain-English explanations of math indicators, realistic profit/loss bounds, and risk-free paper trading to test strategies.

### Community Analyst / Contributor
Needs a structured way to publish bullish or bearish stock theses attached to verifiable mathematical prediction snapshots and simulated P&L records.

### Admin / Moderator
Needs visibility into API health, cached market data freshness, user posts, and compliance disclaimers.

## 4. Functional Requirements

### FR-01 Authentication & User Profile
Users can register, log in, log out, manage their profile, and view their simulated portfolio statistics.

### FR-02 Stock Search & Market Data Caching
Users can search tickers (e.g., `RELIANCE.NS`, `TCS.NS`, `AAPL`, `NVDA`). Backend fetches historical OHLCV and fundamental data via `yfinance` and caches it in PostgreSQL with freshness timestamps.

### FR-03 Multi-Factor Mathematical Prediction Engine
System computes 100% of engineered descriptive, calculus, stochastic, time-series, ML, fundamental, and sentiment features and combines base models using a walk-forward `StackingClassifier` Meta-Learner (no hardcoded heuristic weights).

### FR-04 Interactive Stock Graph & Forecast Cone
Frontend renders interactive candlestick charts, volume histograms, moving averages, Bollinger Bands, Entry/Target/Stop-Loss horizontal lines, and a 7-day shaded Monte Carlo + ARIMA forecast cone.

### FR-05 Profit & Loss (P&L) Calculator & Virtual Wallet
Users start with a virtual paper-trading balance (e.g., ₹1,00,000 / $10,000), enter a trade amount, see projected profit and potential loss, and execute simulated Long (Buy) or Short (Sell) paper trades.

### FR-06 Portfolio & Realized/Unrealized P&L Tracker
System tracks open positions, closed trades, win-rate percentage, realized P&L, unrealized P&L, and equity curve history.

### FR-07 Community Analysis Feed
Users can create posts tagged with a stock ticker and stance (`Bullish` / `Bearish`), automatically embedding the live mathematical prediction card, and interact via upvotes, comments, and ticker filters.

### FR-08 Educational & Regulatory Disclaimer
System persistently displays a clear notice that all forecasts and paper trades are educational mathematical estimates and not financial advice.

## 5. Non-Functional Requirements
- Responsive dark-mode financial terminal UI
- Tabular monospaced numbers (`tabular-nums`) for all prices, percentages, and P&L counters
- Strict `TimeSeriesSplit` validation (no future data leakage)
- Server-side input validation and rate-limit protection for market data APIs
- Role-based authorization and secure authentication
- Observable logs and no hardcoded secrets

## 6. Product Metrics
- Prediction computation latency (< 3 seconds cached, < 8 seconds cold)
- Walk-forward out-of-fold accuracy and Brier calibration score per ticker
- Paper trade simulation completion rate
- Community post creation and engagement rate
- API cache hit ratio

## 7. Assumptions
All architectural and modeling assumptions must be documented and validated before expanding to live brokerage execution or intraday tick data.

## 8. Out of Scope
Real-money brokerage order routing, paid subscription billing, high-frequency tick-by-tick WebSocket streaming, options chain Greeks, and automated tax filing are not MVP requirements.
