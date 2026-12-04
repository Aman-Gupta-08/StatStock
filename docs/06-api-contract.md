# API Contract

Base path: `/api/v1`

## Standard Success Envelope
```json
{
  "success": true,
  "data": {},
  "message": "Operation completed"
}
```

## Standard Error Envelope
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human-readable error message",
    "fields": {}
  }
}
```

## Core Routes

### Authentication & Wallet
- `POST /api/v1/auth/register` — Create user account + initialize virtual wallet
- `POST /api/v1/auth/login` — Authenticate user and return token
- `GET /api/v1/auth/me` — Get current user profile, virtual cash balance, and net P&L summary

### Market Data & Mathematical Prediction
- `GET /api/v1/stocks/search?q=RELIANCE` — Search supported tickers
- `POST /api/v1/predict` — Run full-capacity stacking mathematical prediction for `{ "ticker": "RELIANCE.NS" }`
- `GET /api/v1/predictions/{predictionId}` — Retrieve a saved prediction snapshot

### Paper Trading & P&L Portfolio
- `GET /api/v1/trades` — List user's open and closed paper trades + realized/unrealized P&L metrics
- `POST /api/v1/trades` — Execute a simulated paper trade (`ticker`, `direction`, `investedAmount`, `predictionId`)
- `POST /api/v1/trades/{tradeId}/close` — Close an open paper trade at current market price and realize P&L

### Community Feed
- `GET /api/v1/posts?ticker=&stance=&page=1` — Paginated community posts with embedded prediction snapshots
- `POST /api/v1/posts` — Create a stock thesis post linked to a `predictionId`
- `POST /api/v1/posts/{postId}/upvote` — Toggle upvote on a post
- `GET /api/v1/posts/{postId}/comments` — Fetch comments for a post
- `POST /api/v1/posts/{postId}/comments` — Add a comment to a post

## Contract Rules
- Validate all ticker symbols and numeric amounts server-side via Pydantic.
- Enforce user ownership on trade closures and post edits/deletions.
- Never alter historical `PredictionSnapshot` records once attached to a post or trade.
- Document any contract deviation before changing frontend expectations.
