from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from typing import Dict, List, Optional

from sqlalchemy.orm import Session

from app.engine.data_loader import (
    MarketDataUnavailableError,
    TickerNotFoundError,
    get_latest_price,
    normalize_ticker,
)
from app.models.enums import TradeDirection, TradeStatus
from app.models.paper_trade import PaperTrade
from app.models.prediction import PredictionSnapshot
from app.models.user import User
from app.schemas.trade import (
    CloseTradeResponse,
    CreatePaperTradeRequest,
    PaperTradeResponse,
    PortfolioSummaryResponse,
    TradesListResponse,
)
from app.services.exceptions import DomainError

_QUANT_4 = Decimal("0.0001")


def _d4(value: float | Decimal) -> Decimal:
    return Decimal(str(value)).quantize(_QUANT_4, rounding=ROUND_HALF_UP)


def _infer_currency(ticker: str, fallback: str = "INR") -> str:
    upper = ticker.upper()
    if upper.endswith(".NS") or upper.endswith(".BO"):
        return "INR"
    if "." not in upper:
        return "USD"
    return fallback


def _trade_to_response(
    trade: PaperTrade,
    current_price: Optional[float] = None,
    default_currency: str = "INR",
) -> PaperTradeResponse:
    unrealized_pnl: Optional[float] = None
    unrealized_pct: Optional[float] = None
    current_value: Optional[float] = None

    if trade.status == TradeStatus.OPEN and current_price is not None:
        entry = float(trade.entry_price)
        qty = float(trade.quantity)
        invested = float(trade.invested_amount)
        if trade.direction == TradeDirection.LONG:
            pnl = (current_price - entry) * qty
        else:
            pnl = (entry - current_price) * qty
        unrealized_pnl = round(pnl, 4)
        unrealized_pct = round((pnl / invested) * 100.0, 2) if invested > 0 else 0.0
        current_value = round(invested + pnl, 4)

    return PaperTradeResponse(
        tradeId=trade.trade_id,
        userId=trade.user_id,
        predictionId=trade.prediction_id,
        ticker=trade.ticker,
        direction=trade.direction,
        quantity=float(trade.quantity),
        entryPrice=float(trade.entry_price),
        targetPrice=float(trade.target_price),
        stopLossPrice=float(trade.stop_loss_price),
        exitPrice=float(trade.exit_price) if trade.exit_price is not None else None,
        investedAmount=float(trade.invested_amount),
        realizedPnl=float(trade.realized_pnl) if trade.realized_pnl is not None else None,
        status=trade.status,
        openedAt=trade.opened_at,
        closedAt=trade.closed_at,
        currentPrice=round(current_price, 4) if current_price is not None else None,
        unrealizedPnl=unrealized_pnl,
        unrealizedPnlPercent=unrealized_pct,
        currentValue=current_value,
        currency=_infer_currency(trade.ticker, default_currency),
    )


def open_paper_trade(
    db: Session, user: User, payload: CreatePaperTradeRequest
) -> CloseTradeResponse:
    ticker = normalize_ticker(payload.ticker)
    invested = _d4(payload.investedAmount)

    if invested <= Decimal("0.0000"):
        raise DomainError(
            status_code=400,
            code="VALIDATION_ERROR",
            message="Investment amount must be greater than zero.",
            fields={"investedAmount": "Must be positive"},
        )

    if user.virtual_balance < invested:
        raise DomainError(
            status_code=400,
            code="INSUFFICIENT_FUNDS",
            message=(
                f"Insufficient virtual wallet balance. Available: {float(user.virtual_balance):.2f}, "
                f"requested: {float(invested):.2f}."
            ),
            fields={"investedAmount": "Exceeds available virtual balance"},
        )

    prediction = (
        db.query(PredictionSnapshot)
        .filter(PredictionSnapshot.prediction_id == payload.predictionId)
        .first()
    )
    if prediction is None:
        raise DomainError(
            status_code=404,
            code="PREDICTION_NOT_FOUND",
            message=f"Prediction snapshot '{payload.predictionId}' was not found.",
        )
    if prediction.ticker != ticker:
        raise DomainError(
            status_code=400,
            code="TICKER_MISMATCH",
            message=f"Prediction snapshot belongs to '{prediction.ticker}', not '{ticker}'.",
            fields={"ticker": "Does not match linked predictionId"},
        )

    try:
        live_price = get_latest_price(ticker, db=db)
        entry_price = _d4(live_price)
    except (MarketDataUnavailableError, TickerNotFoundError):
        entry_price = _d4(prediction.entry_price)

    if entry_price <= Decimal("0.0000"):
        raise DomainError(
            status_code=400,
            code="INVALID_ENTRY_PRICE",
            message="Entry price must be positive.",
        )

    quantity = (invested / entry_price).quantize(_QUANT_4, rounding=ROUND_HALF_UP)

    # Align target & stop-loss bounds with selected direction
    snap_entry = _d4(prediction.entry_price)
    snap_target = _d4(prediction.target_price)
    snap_stop = _d4(prediction.stop_loss_price)

    reward_dist = abs(snap_target - snap_entry)
    risk_dist = abs(snap_entry - snap_stop)
    if payload.direction == TradeDirection.LONG:
        target_price = entry_price + reward_dist
        stop_loss_price = max(Decimal("0.0100"), entry_price - risk_dist)
    else:
        target_price = max(Decimal("0.0100"), entry_price - reward_dist)
        stop_loss_price = entry_price + risk_dist

    user.virtual_balance = (user.virtual_balance - invested).quantize(
        _QUANT_4, rounding=ROUND_HALF_UP
    )

    trade = PaperTrade(
        user_id=user.user_id,
        prediction_id=prediction.prediction_id,
        ticker=ticker,
        direction=payload.direction,
        quantity=quantity,
        entry_price=entry_price,
        target_price=target_price,
        stop_loss_price=stop_loss_price,
        invested_amount=invested,
        status=TradeStatus.OPEN,
    )
    db.add(trade)
    db.commit()
    db.refresh(trade)
    db.refresh(user)

    return CloseTradeResponse(
        trade=_trade_to_response(
            trade,
            current_price=float(entry_price),
            default_currency=user.currency_preference,
        ),
        virtualBalance=float(user.virtual_balance),
    )


def close_paper_trade(db: Session, user: User, trade_id: str) -> CloseTradeResponse:
    trade = db.query(PaperTrade).filter(PaperTrade.trade_id == trade_id).first()
    if trade is None:
        raise DomainError(
            status_code=404,
            code="TRADE_NOT_FOUND",
            message=f"Paper trade '{trade_id}' was not found.",
        )
    if trade.user_id != user.user_id:
        raise DomainError(
            status_code=403,
            code="FORBIDDEN",
            message="You do not have permission to close this paper trade.",
        )
    if trade.status != TradeStatus.OPEN:
        raise DomainError(
            status_code=400,
            code="TRADE_ALREADY_CLOSED",
            message=f"Trade '{trade_id}' is already closed ({trade.status.value}).",
        )

    latest_price = get_latest_price(trade.ticker, db=db)
    exit_price = _d4(latest_price)

    if trade.direction == TradeDirection.LONG:
        pnl = (exit_price - trade.entry_price) * trade.quantity
        if exit_price >= trade.target_price:
            final_status = TradeStatus.TARGET_HIT
        elif exit_price <= trade.stop_loss_price:
            final_status = TradeStatus.STOPPED_OUT
        else:
            final_status = TradeStatus.CLOSED
    else:
        pnl = (trade.entry_price - exit_price) * trade.quantity
        if exit_price <= trade.target_price:
            final_status = TradeStatus.TARGET_HIT
        elif exit_price >= trade.stop_loss_price:
            final_status = TradeStatus.STOPPED_OUT
        else:
            final_status = TradeStatus.CLOSED

    realized_pnl = pnl.quantize(_QUANT_4, rounding=ROUND_HALF_UP)
    payout = max(Decimal("0.0000"), trade.invested_amount + realized_pnl)

    trade.exit_price = exit_price
    trade.realized_pnl = realized_pnl
    trade.status = final_status
    trade.closed_at = datetime.now(timezone.utc)

    user.virtual_balance = (user.virtual_balance + payout).quantize(
        _QUANT_4, rounding=ROUND_HALF_UP
    )

    db.commit()
    db.refresh(trade)
    db.refresh(user)

    return CloseTradeResponse(
        trade=_trade_to_response(
            trade,
            current_price=float(exit_price),
            default_currency=user.currency_preference,
        ),
        virtualBalance=float(user.virtual_balance),
    )


def list_user_trades(db: Session, user: User) -> TradesListResponse:
    trades = (
        db.query(PaperTrade)
        .filter(PaperTrade.user_id == user.user_id)
        .order_by(PaperTrade.opened_at.desc())
        .all()
    )

    # Fetch live quotes once per unique open ticker
    open_tickers = {t.ticker for t in trades if t.status == TradeStatus.OPEN}
    live_prices: Dict[str, Optional[float]] = {}
    for ticker in open_tickers:
        try:
            live_prices[ticker] = get_latest_price(ticker, db=db)
        except (MarketDataUnavailableError, TickerNotFoundError):
            live_prices[ticker] = None

    trade_responses: List[PaperTradeResponse] = []
    invested_open = Decimal("0.0000")
    unrealized_total = Decimal("0.0000")
    realized_total = Decimal("0.0000")
    winning_closed = 0
    total_closed = 0

    for t in trades:
        cur_price = live_prices.get(t.ticker) if t.status == TradeStatus.OPEN else None
        resp = _trade_to_response(
            t,
            current_price=cur_price,
            default_currency=user.currency_preference,
        )
        trade_responses.append(resp)

        if t.status == TradeStatus.OPEN:
            invested_open += t.invested_amount
            if resp.unrealizedPnl is not None:
                unrealized_total += _d4(resp.unrealizedPnl)
        else:
            total_closed += 1
            pnl_val = t.realized_pnl or Decimal("0.0000")
            realized_total += pnl_val
            if pnl_val > Decimal("0.0000"):
                winning_closed += 1

    open_positions_value = (invested_open + unrealized_total).quantize(
        _QUANT_4, rounding=ROUND_HALF_UP
    )
    total_portfolio_value = (user.virtual_balance + open_positions_value).quantize(
        _QUANT_4, rounding=ROUND_HALF_UP
    )
    win_rate = (
        round((winning_closed / total_closed) * 100.0, 2) if total_closed > 0 else 0.0
    )

    metrics = PortfolioSummaryResponse(
        availableCash=float(user.virtual_balance),
        investedAmount=float(invested_open),
        openPositionsValue=float(open_positions_value),
        totalPortfolioValue=float(total_portfolio_value),
        realizedPnl=float(realized_total),
        unrealizedPnl=float(unrealized_total),
        winRate=win_rate,
        winningTrades=winning_closed,
        totalClosedTrades=total_closed,
        currency=user.currency_preference,
    )

    return TradesListResponse(trades=trade_responses, metrics=metrics)
