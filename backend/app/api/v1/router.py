from fastapi import APIRouter

from app.api.v1 import auth, posts, predict, trades
from app.schemas.common import ok_response

api_v1_router = APIRouter(prefix="/api/v1")


@api_v1_router.get("/health", tags=["Health"])
def health_check():
    return ok_response({"status": "ok"}, message="QuantPulse API is healthy")


api_v1_router.include_router(auth.router)
api_v1_router.include_router(predict.router)
api_v1_router.include_router(trades.router)
api_v1_router.include_router(posts.router)
