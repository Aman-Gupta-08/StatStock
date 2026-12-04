# Architecture

## Directory Structure
```text
quantpulse/
├── backend/
│   ├── app/
│   │   ├── api/
│   │   │   └── v1/
│   │   │       ├── auth.py
│   │   │       ├── predict.py
│   │   │       ├── trades.py
│   │   │       └── posts.py
│   │   ├── engine/
│   │   │   ├── data_loader.py       # yfinance fetching + PostgreSQL cache
│   │   │   ├── features.py          # 100% math, calculus & technical indicators
│   │   │   ├── stochastic.py        # Monte Carlo GBM, ARIMA, GARCH volatility
│   │   │   ├── stacking_model.py    # TimeSeriesSplit + StackingClassifier Meta-Learner
│   │   │   └── risk_levels.py       # Entry, Target, Stop-Loss & Risk/Reward math
│   │   ├── models/                  # SQLAlchemy ORM models
│   │   ├── schemas/                 # Pydantic request/response schemas
│   │   ├── services/                # Wallet, P&L ledger, and community services
│   │   └── core/                    # Config, DB session, security
│   ├── tests/
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   │   ├── page.tsx             # Community Feed + Market Summary
│   │   │   ├── analyze/page.tsx     # Stock Graph + Stacking Engine + P&L Calculator
│   │   │   └── portfolio/page.tsx   # Virtual Wallet + Open/Closed P&L Tracker
│   │   ├── components/
│   │   │   ├── charts/              # TradingView Lightweight Charts + Forecast Cone
│   │   │   ├── prediction/          # Meta-Learner probability & math driver cards
│   │   │   ├── trading/             # Profit & Loss calculator & paper trade modal
│   │   │   └── community/           # Post cards, embedded snapshots, comments
│   │   ├── lib/                     # Typed API client & currency formatters
│   │   └── types/                   # TypeScript interfaces matching API contract
│   └── package.json
└── docs/                            # Product & engineering specifications
```

## Architectural Principles
- **Separation of Concerns:** All math and ML models live strictly inside `backend/app/engine/`; API routes remain thin wrappers around services.
- **Zero Hardcoded Weights:** Base models train on 100% of engineered features and combine via out-of-fold `StackingClassifier` optimization.
- **Financial Precision:** Store monetary balances and P&L values using `Numeric(14, 4)` in PostgreSQL to avoid floating-point rounding drift.
- **Strict Chronology:** Every ML split uses `TimeSeriesSplit` so future prices never leak into training folds.
