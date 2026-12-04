from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.user import User
from app.schemas.auth import AuthMeOut, AuthTokenOut, LoginRequest, RegisterRequest
from app.schemas.common import ApiSuccessResponse, ok_response
from app.services.auth_service import (
    authenticate_user,
    get_auth_me,
    get_current_user,
    register_user,
)

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post(
    "/register",
    response_model=ApiSuccessResponse[AuthTokenOut],
    status_code=status.HTTP_201_CREATED,
)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    data = register_user(db, payload)
    return ok_response(data, message="Account created and virtual wallet initialized")


@router.post(
    "/login",
    response_model=ApiSuccessResponse[AuthTokenOut],
)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    data = authenticate_user(db, payload)
    return ok_response(data, message="Login successful")


@router.get(
    "/me",
    response_model=ApiSuccessResponse[AuthMeOut],
)
def me(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    data = get_auth_me(db, current_user)
    return ok_response(data, message="Profile and wallet retrieved")
