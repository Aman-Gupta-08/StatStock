from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

CurrencyCode = Literal["INR", "USD"]


class RegisterRequest(BaseModel):
    username: str = Field(..., min_length=3, max_length=64, pattern=r"^[A-Za-z0-9_.-]+$")
    email: str = Field(..., min_length=5, max_length=255)
    password: str = Field(..., min_length=6, max_length=128)
    currencyPreference: CurrencyCode = "INR"


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=255)
    password: str = Field(..., min_length=1, max_length=128)


class UserOut(BaseModel):
    userId: str
    username: str
    email: str
    virtualBalance: float
    currencyPreference: str
    createdAt: datetime
    updatedAt: datetime


class WalletSummaryOut(BaseModel):
    availableCash: float
    investedAmount: float
    netPnl: float
    netPnlPercent: float
    currency: str


class AuthTokenOut(BaseModel):
    accessToken: str
    tokenType: str = "bearer"
    user: UserOut


class AuthMeOut(BaseModel):
    user: UserOut
    wallet: WalletSummaryOut
