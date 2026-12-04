# UI/UX System

## Visual Theme & Financial Color Semantics
- **Background Canvas:** Deep Slate (`#0B0F19`)
- **Elevated Cards / Panels:** Charcoal (`#111827`) with subtle borders (`#1F2937`)
- **Profit / Bullish / Price Up:** Emerald Green (`#10B981`)
- **Loss / Bearish / Price Down:** Crimson Red (`#EF4444`)
- **Target / Capital / Forecast Cone Accent:** Amber Gold (`#F59E0B`) and Cyan (`#06B6D4`)
- **Typography:** Inter / Geist Sans for UI labels; `tabular-nums` monospaced styling for all prices, percentages, shares, and P&L counters.

## Core Screens & Modules

### 1. Top Market & Virtual Wallet Header
- Scrolling/fixed ticker strip (`NIFTY 50`, `SENSEX`, `S&P 500`, `NASDAQ`)
- Virtual Wallet pill displaying Available Cash, Invested Amount, and Live Net P&L (`+₹4,250 / +4.25%`)

### 2. Stock Graph & Prediction Lab (`/analyze`)
- Ticker search bar with quick presets (`RELIANCE.NS`, `TCS.NS`, `INFY.NS`, `AAPL`, `NVDA`)
- **Interactive Financial Chart (`lightweight-charts`):** Candlesticks, volume histogram, toggleable 20/50 SMA & Bollinger Bands, horizontal Entry/Target/Stop-Loss lines, and 7-day shaded Monte Carlo + ARIMA forecast cone
- **Meta-Learner Verdict Card:** Calibrated `P(Up)` vs. `P(Down)` meter, walk-forward accuracy score, and top mathematical drivers
- **Profit & Loss (P&L) Calculator:** Investment input field, projected profit at Target, max loss at Stop-Loss, Risk-to-Reward visual bar, and "Simulate Paper Trade" button

### 3. Portfolio & P&L Tracker (`/portfolio`)
- Summary KPI cards: Total Portfolio Value, Realized P&L, Unrealized P&L, and Win Rate (%)
- Open Positions table with live P&L and "Close Trade" action
- Closed Trade History ledger

### 4. Community Analysis Feed (`/`)
- Create Post composer attaching a ticker, Bullish/Bearish stance, and live prediction snapshot
- Feed cards showing mini price chart, `P(Up)` badge, Target/Stop-Loss levels, upvote counter, and expandable comments
- Persistent educational & non-financial-advice footer banner

## Required UI States
Every data-driven component must handle: `loading` (skeleton shimmer), `empty` (clear call to action), `error` (actionable retry message), `stale-data` (last updated timestamp badge), and `insufficient-funds` (for paper trades).
