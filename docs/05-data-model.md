# Data Model

## User
userId, username, email, passwordHash, virtualBalance, currencyPreference, createdAt, updatedAt

## StockCache
ticker, exchange, companyName, currency, ohlcvJson, fundamentalsJson, lastFetchedAt

## PredictionSnapshot
predictionId, ticker, currentPrice, probUp, probDown, verdict, entryPrice, targetPrice, stopLossPrice, riskRewardRatio, walkForwardAccuracy, forecastConeJson, mathDriversJson, createdAt

## PaperTrade
tradeId, userId, predictionId, ticker, direction (`LONG` | `SHORT`), quantity, entryPrice, targetPrice, stopLossPrice, exitPrice, investedAmount, realizedPnl, status (`OPEN` | `CLOSED` | `STOPPED_OUT` | `TARGET_HIT`), openedAt, closedAt

## Post
postId, userId, predictionId, ticker, stance (`BULLISH` | `BEARISH`), title, body, upvoteCount, createdAt, updatedAt

## PostUpvote
upvoteId, postId, userId, createdAt

## Comment
commentId, postId, userId, body, createdAt, updatedAt

## Status Enums
- **Prediction Verdict:** `LIKELY_UP`, `LIKELY_DOWN`, `NEUTRAL`
- **Trade Direction:** `LONG`, `SHORT`
- **Trade Status:** `OPEN`, `CLOSED`, `TARGET_HIT`, `STOPPED_OUT`
- **Post Stance:** `BULLISH`, `BEARISH`
