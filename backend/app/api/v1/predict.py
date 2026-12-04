from typing import List

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.schemas.common import ApiSuccessResponse, ok_response
from app.schemas.prediction import (
    PredictRequest,
    PredictionSnapshotOut,
    StockSearchItemOut,
)
from app.services.prediction_service import (
    get_prediction_by_id_service,
    run_prediction_service,
    search_stocks_service,
)

router = APIRouter(tags=["Market Data & Predictions"])


@router.get(
    "/stocks/search",
    response_model=ApiSuccessResponse[List[StockSearchItemOut]],
)
def search_stocks(
    q: str = Query(..., min_length=1, max_length=32),
    db: Session = Depends(get_db),
):
    data = search_stocks_service(db, q)
    return ok_response(data, message="Ticker search completed")


@router.post(
    "/predict",
    response_model=ApiSuccessResponse[PredictionSnapshotOut],
)
def run_prediction(payload: PredictRequest, db: Session = Depends(get_db)):
    data = run_prediction_service(db, payload.ticker)
    return ok_response(data, message="Prediction generated")


@router.get(
    "/predictions/{predictionId}",
    response_model=ApiSuccessResponse[PredictionSnapshotOut],
)
def get_prediction(predictionId: str, db: Session = Depends(get_db)):
    data = get_prediction_by_id_service(db, predictionId)
    return ok_response(data, message="Prediction snapshot retrieved")
