# Approved Scope

## P0 — MVP
- User registration, login, and profile management
- Virtual money wallet initialization (default paper capital)
- Ticker search supporting US (`AAPL`) and Indian NSE (`RELIANCE.NS`, `TCS.NS`) equities
- PostgreSQL OHLCV market data caching via `yfinance`
- Full-feature mathematical engineering pipeline (log returns, lagged returns, 1st/2nd derivatives, SMA/EMA, RSI, MACD, Bollinger Bands, Volume Z-score, OLS slope & $R^2$)
- Stochastic & time-series engines (2,000-path Monte Carlo GBM, ARIMA price forecast, GARCH volatility)
- Base ML classifiers (`LogisticRegression`, `RandomForestClassifier`, `XGBClassifier`) trained with `TimeSeriesSplit`
- Zero-fixed-weight `StackingClassifier` Meta-Learner outputting calibrated `P(Up)` / `P(Down)`
- Entry Price, Target Price (Take-Profit), Stop-Loss Price, and Risk-to-Reward ratio calculation
- Interactive candlestick + volume + forecast-cone graph (`lightweight-charts`)
- Profit & Loss (P&L) position size calculator and simulated paper trade execution
- Portfolio & P&L tracker (open positions, closed trades, realized/unrealized P&L, win rate)
- Community stock thesis feed with embedded live prediction snapshots, upvotes, and comments
- Educational / non-financial-advice disclaimer banner

## P1 — Later
- Watchlists and price/signal alerts
- User leaderboard ranked by verified paper-trade P&L and prediction accuracy
- Multi-timeframe analysis (1H, 1D, 1W candles)
- Backtesting simulator across custom historical date ranges
- News headline sentiment integration (`VADER` / `FinBERT`)

## P2 — Future
- Real broker API integration (Zerodha Kite Connect / Alpaca)
- Custom user-built formula/indicator builder
- Sector correlation heatmaps and portfolio optimization (Markowitz Efficient Frontier)
- Mobile native apps

## Scope Enforcement
If a requested task falls under P1 or P2, identify it clearly and ask for explicit approval before implementing it.
