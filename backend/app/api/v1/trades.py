from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.user import User
from app.schemas.common import ApiSuccessResponse, ok_response
from app.schemas.trade import (
    CloseTradeResponse,
    CreatePaperTradeRequest,
    TradesListResponse,
)
from app.services.auth_service import get_current_user
from app.services.trade_service import (
    close_paper_trade,
    list_user_trades,
    open_paper_trade,
)

router = APIRouter(prefix="/trades", tags=["Paper Trading & Portfolio"])


@router.get(
    "",
    response_model=ApiSuccessResponse[TradesListResponse],
)
def list_trades(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    data = list_user_trades(db, current_user)
    return ok_response(data, message="Portfolio trades retrieved")


@router.post(
    "",
    response_model=ApiSuccessResponse[CloseTradeResponse],
    status_code=status.HTTP_201_CREATED,
)
def create_trade(
    payload: CreatePaperTradeRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    data = open_paper_trade(db, current_user, payload)
    return ok_response(data, message="Simulated paper trade opened")


@router.post(
    "/{tradeId}/close",
    response_model=ApiSuccessResponse[CloseTradeResponse],
)
def close_trade(
    tradeId: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    data = close_paper_trade(db, current_user, tradeId)
    return ok_response(data, message="Paper trade closed and P&L realized")
