# AI Vibe Coding Rules (For Antigravity IDE)

## Before Writing Code
The AI agent must:
1. Read all specification files in `docs/` (`00` through `09`).
2. Inspect existing repository files and `git status`.
3. Verify the target layer (`backend` vs `frontend`) before creating or modifying files.
4. Explain the exact vertical slice being implemented.
5. List files to create or modify.
6. List assumptions and acceptance criteria.
7. Ask for confirmation before changing approved scope or database schemas.

## Never Do
- Never replace the walk-forward `StackingClassifier` Meta-Learner with arbitrary hardcoded heuristic weights.
- Never use random train/test splits (`train_test_split(shuffle=True)`) on time-series stock data—always use `TimeSeriesSplit`.
- Never generate fake or hardcoded stock prices when `yfinance` fails; surface a clean error state instead.
- Never invent API routes, database columns, or metrics that contradict `05-data-model.md` and `06-api-contract.md`.
- Never commit `.env` files, database passwords, or API keys.
- Never claim an endpoint or UI component works without running verification tests.

## Implementation Order
1. PostgreSQL database schema & SQLAlchemy models (`05-data-model.md`)
2. Mathematical & statistical engine (`features.py`, `stochastic.py`, `stacking_model.py`, `risk_levels.py`)
3. FastAPI REST endpoints & Pydantic validation (`06-api-contract.md`)
4. Backend unit & integration tests
5. Next.js typed API client & layout shell (`08-ui-ux-system.md`)
6. Interactive `lightweight-charts` graph + P&L calculator
7. Portfolio P&L tracker & Community Feed integration
8. End-to-end verification & documentation sync

## Required Final Report (After Every Task)
```text
Implemented:
Files created/changed:
API/database changes:
Tests actually run:
Known limitations:
Manual verification steps:
Next recommended task:
```

## Prompt Isolation
Execute one vertical slice per prompt (e.g., Backend Math Engine first, then Backend API & DB, then Frontend Chart & P&L UI). Do not mix unrelated tasks in a single step.
