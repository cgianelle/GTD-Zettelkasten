from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, Field, field_validator

from app.services.auth import BCRYPT_MAX_PASSWORD_BYTES, password_fits_bcrypt


class LoginRequest(BaseModel):
    username: str = Field(max_length=64)
    # Over-long passwords are accepted here and simply fail verification (401), not a 500.
    password: str = Field(max_length=1024)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    must_change_password: bool


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(max_length=1024)
    new_password: str = Field(min_length=8)

    @field_validator("new_password")
    @classmethod
    def _fits_bcrypt(cls, value: str) -> str:
        if not password_fits_bcrypt(value):
            raise ValueError(f"password must be at most {BCRYPT_MAX_PASSWORD_BYTES} bytes")
        return value


class UserResponse(BaseModel):
    id: int
    username: str
    is_admin: bool
    is_active: bool
    must_change_password: bool
    created_at: datetime
    last_login_at: Optional[datetime] = None

    model_config = {"from_attributes": True}


class UserWithTemporaryPassword(UserResponse):
    """Returned once when an account is created or reset; the password is never retrievable again."""

    temporary_password: str


class UserCreateRequest(BaseModel):
    username: str = Field(min_length=2, max_length=64)
    is_admin: bool = False


class UserUpdateRequest(BaseModel):
    username: Optional[str] = Field(default=None, min_length=2, max_length=64)
    is_admin: Optional[bool] = None
    is_active: Optional[bool] = None


class FavoritesResponse(BaseModel):
    favorites: List[str]


class FavoritesUpdateRequest(BaseModel):
    favorites: List[str]
