from decimal import Decimal
from typing import Optional

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import create_access_token, decode_access_token, hash_password, verify_password
from app.models.enums import TradeStatus
from app.models.paper_trade import PaperTrade
from app.models.user import User
from app.schemas.auth import (
    AuthMeOut,
    AuthTokenOut,
    LoginRequest,
    RegisterRequest,
    UserOut,
    WalletSummaryOut,
)
from app.services.exceptions import DomainError

_bearer_scheme = HTTPBearer(auto_error=False)
_INITIAL_VIRTUAL_CAPITAL = Decimal("100000.0000")


def user_to_out(user: User) -> UserOut:
    return UserOut(
        userId=user.user_id,
        username=user.username,
        email=user.email,
        virtualBalance=float(user.virtual_balance),
        currencyPreference=user.currency_preference,
        createdAt=user.created_at,
        updatedAt=user.updated_at,
    )


def build_wallet_summary(db: Session, user: User) -> WalletSummaryOut:
    trades = db.query(PaperTrade).filter(PaperTrade.user_id == user.user_id).all()
    invested = sum(
        (t.invested_amount for t in trades if t.status == TradeStatus.OPEN),
        Decimal("0.0000"),
    )
    realized = sum(
        (
            t.realized_pnl or Decimal("0.0000")
            for t in trades
            if t.status != TradeStatus.OPEN
        ),
        Decimal("0.0000"),
    )
    net_pct = (
        float((realized / _INITIAL_VIRTUAL_CAPITAL) * Decimal("100"))
        if _INITIAL_VIRTUAL_CAPITAL > 0
        else 0.0
    )
    return WalletSummaryOut(
        availableCash=float(user.virtual_balance),
        investedAmount=float(invested),
        netPnl=float(realized),
        netPnlPercent=round(net_pct, 2),
        currency=user.currency_preference,
    )


def register_user(db: Session, payload: RegisterRequest) -> AuthTokenOut:
    email_norm = payload.email.strip().lower()
    username_norm = payload.username.strip()

    if db.query(User).filter(User.email == email_norm).first() is not None:
        raise DomainError(
            status_code=409,
            code="EMAIL_ALREADY_EXISTS",
            message="An account with this email already exists.",
            fields={"email": "Email is already registered"},
        )
    if db.query(User).filter(User.username == username_norm).first() is not None:
        raise DomainError(
            status_code=409,
            code="USERNAME_ALREADY_EXISTS",
            message="This username is already taken.",
            fields={"username": "Username is already taken"},
        )

    user = User(
        username=username_norm,
        email=email_norm,
        password_hash=hash_password(payload.password),
        virtual_balance=_INITIAL_VIRTUAL_CAPITAL,
        currency_preference=payload.currencyPreference,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token(subject=user.user_id)
    return AuthTokenOut(
        accessToken=token,
        tokenType="bearer",
        user=user_to_out(user),
    )


def authenticate_user(db: Session, payload: LoginRequest) -> AuthTokenOut:
    email_norm = payload.email.strip().lower()
    user = db.query(User).filter(User.email == email_norm).first()
    if user is None or not verify_password(payload.password, user.password_hash):
        raise DomainError(
            status_code=401,
            code="INVALID_CREDENTIALS",
            message="Invalid email or password.",
        )

    token = create_access_token(subject=user.user_id)
    return AuthTokenOut(
        accessToken=token,
        tokenType="bearer",
        user=user_to_out(user),
    )


def get_auth_me(db: Session, user: User) -> AuthMeOut:
    return AuthMeOut(
        user=user_to_out(user),
        wallet=build_wallet_summary(db, user),
    )


def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(_bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    if credentials is None or not credentials.credentials:
        raise DomainError(
            status_code=401,
            code="UNAUTHORIZED",
            message="Authentication credentials were not provided.",
        )

    payload = decode_access_token(credentials.credentials)
    if payload is None or not payload.get("sub"):
        raise DomainError(
            status_code=401,
            code="INVALID_TOKEN",
            message="Authentication token is invalid or expired.",
        )

    user = db.query(User).filter(User.user_id == str(payload["sub"])).first()
    if user is None:
        raise DomainError(
            status_code=401,
            code="USER_NOT_FOUND",
            message="Authenticated user account no longer exists.",
        )
    return user


def get_optional_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(_bearer_scheme),
    db: Session = Depends(get_db),
) -> Optional[User]:
    if credentials is None or not credentials.credentials:
        return None
    payload = decode_access_token(credentials.credentials)
    if payload is None or not payload.get("sub"):
        return None
    return db.query(User).filter(User.user_id == str(payload["sub"])).first()
