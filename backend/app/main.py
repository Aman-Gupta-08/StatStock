from contextlib import asynccontextmanager
from typing import Dict

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.v1.router import api_v1_router
from app.core.config import get_settings
from app.core.database import engine
from app.engine.data_loader import MarketDataUnavailableError, TickerNotFoundError
from app.models import Base  # noqa: F401 - register ORM metadata
from app.services.exceptions import DomainError


def _error_response(
    status_code: int,
    code: str,
    message: str,
    fields: Dict[str, str] | None = None,
) -> JSONResponse:
    return JSONResponse(
        status_code=status_code,
        content={
            "success": False,
            "error": {
                "code": code,
                "message": message,
                "fields": fields or {},
            },
        },
    )


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings = get_settings()
    if settings.AUTO_CREATE_TABLES:
        Base.metadata.create_all(bind=engine)
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.APP_NAME,
        version="1.0.0",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.exception_handler(DomainError)
    async def domain_error_handler(_request: Request, exc: DomainError):
        return _error_response(
            status_code=exc.status_code,
            code=exc.code,
            message=exc.message,
            fields=exc.fields,
        )

    @app.exception_handler(TickerNotFoundError)
    async def ticker_not_found_handler(_request: Request, exc: TickerNotFoundError):
        return _error_response(
            status_code=404,
            code="TICKER_NOT_FOUND",
            message=str(exc),
            fields={"ticker": str(exc)},
        )

    @app.exception_handler(MarketDataUnavailableError)
    async def market_data_unavailable_handler(
        _request: Request, exc: MarketDataUnavailableError
    ):
        return _error_response(
            status_code=503,
            code="MARKET_DATA_UNAVAILABLE",
            message=str(exc),
        )

    @app.exception_handler(RequestValidationError)
    async def validation_error_handler(
        _request: Request, exc: RequestValidationError
    ):
        fields: Dict[str, str] = {}
        for err in exc.errors():
            loc = ".".join(str(part) for part in err.get("loc", []) if part != "body")
            fields[loc or "request"] = str(err.get("msg", "Invalid value"))
        return _error_response(
            status_code=422,
            code="VALIDATION_ERROR",
            message="Input validation failed.",
            fields=fields,
        )

    @app.exception_handler(HTTPException)
    async def http_exception_handler(_request: Request, exc: HTTPException):
        return _error_response(
            status_code=exc.status_code,
            code="HTTP_ERROR",
            message=str(exc.detail),
        )

    app.include_router(api_v1_router)
    return app


app = create_app()
