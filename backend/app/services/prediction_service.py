from decimal import Decimal
from typing import List, Optional

from sqlalchemy.orm import Session

from app.engine.data_loader import load_market_data, search_tickers
from app.engine.features import prepare_training_and_inference_frames
from app.engine.risk_levels import compute_risk_levels
from app.engine.stacking_model import train_and_predict_stacking
from app.engine.stochastic import run_stochastic_suite
from app.models.prediction import PredictionSnapshot
from app.models.stock_cache import StockCache
from app.schemas.prediction import PredictionSnapshotOut, StockSearchItemOut
from app.services.exceptions import DomainError


def search_stocks_service(db: Session, query: str) -> List[StockSearchItemOut]:
    items = search_tickers(query=query, db=db)
    return [StockSearchItemOut(**item) for item in items]


def snapshot_model_to_out(
    snapshot: PredictionSnapshot,
    stock_cache: Optional[StockCache] = None,
) -> PredictionSnapshotOut:
    ohlcv = stock_cache.ohlcv_json if stock_cache is not None else None
    currency = stock_cache.currency if stock_cache is not None else None
    company_name = stock_cache.company_name if stock_cache is not None else None
    last_fetched_at = stock_cache.last_fetched_at if stock_cache is not None else None

    if currency is None:
        currency = (
            "INR"
            if snapshot.ticker.endswith(".NS") or snapshot.ticker.endswith(".BO")
            else "USD"
        )

    return PredictionSnapshotOut(
        predictionId=snapshot.prediction_id,
        ticker=snapshot.ticker,
        currentPrice=float(snapshot.current_price),
        probUp=float(snapshot.prob_up),
        probDown=float(snapshot.prob_down),
        verdict=snapshot.verdict,
        entryPrice=float(snapshot.entry_price),
        targetPrice=float(snapshot.target_price),
        stopLossPrice=float(snapshot.stop_loss_price),
        riskRewardRatio=float(snapshot.risk_reward_ratio),
        walkForwardAccuracy=float(snapshot.walk_forward_accuracy),
        forecastConeJson=snapshot.forecast_cone_json or [],
        mathDriversJson=snapshot.math_drivers_json or [],
        createdAt=snapshot.created_at,
        currency=currency,
        companyName=company_name,
        ohlcv=ohlcv,
        lastFetchedAt=last_fetched_at,
    )


def run_prediction_service(db: Session, ticker: str) -> PredictionSnapshotOut:
    bundle = load_market_data(ticker=ticker, db=db)

    X_train, y_train, X_latest, enriched_df = prepare_training_and_inference_frames(
        bundle.ohlcv_df
    )
    stochastic = run_stochastic_suite(bundle.ohlcv_df, days=7, n_simulations=2000)
    stacking = train_and_predict_stacking(
        X_train=X_train,
        y_train=y_train,
        X_latest=X_latest,
        enriched_df=enriched_df,
        stochastic=stochastic,
    )

    current_price = float(bundle.ohlcv_df["Close"].iloc[-1])
    risk_levels = compute_risk_levels(
        current_price=current_price,
        enriched_df=enriched_df,
        forecast_cone=stochastic.forecast_cone,
        garch_daily_vol=stochastic.garch_daily_vol,
        verdict=stacking.verdict,
    )

    snapshot = PredictionSnapshot(
        ticker=bundle.ticker,
        current_price=Decimal(str(round(current_price, 4))),
        prob_up=stacking.prob_up,
        prob_down=stacking.prob_down,
        verdict=stacking.verdict,
        entry_price=Decimal(str(round(risk_levels.entry_price, 4))),
        target_price=Decimal(str(round(risk_levels.target_price, 4))),
        stop_loss_price=Decimal(str(round(risk_levels.stop_loss_price, 4))),
        risk_reward_ratio=risk_levels.risk_reward_ratio,
        walk_forward_accuracy=stacking.walk_forward_accuracy,
        forecast_cone_json=stochastic.forecast_cone,
        math_drivers_json=stacking.math_drivers,
    )
    db.add(snapshot)
    db.commit()
    db.refresh(snapshot)

    stock_cache = (
        db.query(StockCache).filter(StockCache.ticker == bundle.ticker).first()
    )
    return snapshot_model_to_out(snapshot, stock_cache=stock_cache)


def get_prediction_by_id_service(
    db: Session, prediction_id: str
) -> PredictionSnapshotOut:
    snapshot = (
        db.query(PredictionSnapshot)
        .filter(PredictionSnapshot.prediction_id == prediction_id)
        .first()
    )
    if snapshot is None:
        raise DomainError(
            status_code=404,
            code="PREDICTION_NOT_FOUND",
            message=f"Prediction snapshot '{prediction_id}' was not found.",
        )
    stock_cache = (
        db.query(StockCache).filter(StockCache.ticker == snapshot.ticker).first()
    )
    return snapshot_model_to_out(snapshot, stock_cache=stock_cache)
