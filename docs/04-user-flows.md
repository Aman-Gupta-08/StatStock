# User Flows

## 1. Stock Analysis & Mathematical Prediction Flow
Enter ticker symbol (e.g., `TCS.NS`) → Backend checks PostgreSQL OHLCV cache (fetches via `yfinance` if stale) → Runs Stage 1 math, stochastic, time-series, and ML models at 100% feature capacity → Stage 2 Meta-Learner optimizes calibrated `P(Up)` / `P(Down)` → Calculates Entry, Target, Stop-Loss, and 7-day forecast cone → Frontend renders interactive candlestick chart, forecast cone, and mathematical driver breakdown.

## 2. Profit & Loss (P&L) Simulation & Paper Trade Flow
View prediction & Entry/Target/Stop-Loss levels → Enter investment capital (e.g., `₹10,000`) in P&L Calculator → UI computes exact share quantity, expected profit at Target, potential loss at Stop-Loss, and Risk-to-Reward ratio → Click "Simulate Buy (Long)" or "Simulate Sell (Short)" → Backend deducts virtual cash from wallet, creates open position, and updates Portfolio P&L tracker.

## 3. Close Paper Trade & Realize P&L Flow
Open Portfolio & P&L Tracker → View open positions with live unrealized P&L → Click "Close Position" at current market price → Backend calculates realized profit/loss, credits virtual wallet balance, updates user win-rate stats, and logs closed trade history.

## 4. Community Stock Sharing Flow
Click "Share Analysis" → Select stock ticker and stance (`Bullish` / `Bearish`) → Write analytical thesis → System automatically attaches current mathematical prediction snapshot (`P(Up)`, Target, Stop-Loss, Mini Chart data) → Publish to Community Feed → Other users filter by ticker, upvote, and comment.
