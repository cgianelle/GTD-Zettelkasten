from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select

from app.dependencies import DbSession, get_current_user
from app.models.user import User
from app.schemas.user import (
    ChangePasswordRequest,
    FavoritesResponse,
    FavoritesUpdateRequest,
    LoginRequest,
    TokenResponse,
    UserResponse,
)
from app.services import login_throttle
from app.services.auth import (
    create_access_token,
    hash_password,
    spend_password_verification_time,
    verify_password,
)

router = APIRouter(prefix="/auth", tags=["auth"])

CurrentAccount = Depends(get_current_user)


def _bad_credentials(username: str) -> HTTPException:
    login_throttle.record_failure(username)
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Incorrect username or password",
    )


def _token_response(user: User) -> TokenResponse:
    token = create_access_token(
        subject=user.id,
        username=user.username,
        is_admin=user.is_admin,
        must_change_password=user.must_change_password,
    )
    return TokenResponse(
        access_token=token,
        token_type="bearer",
        must_change_password=user.must_change_password,
    )


@router.post("/login", response_model=TokenResponse)
async def login(data: LoginRequest, db: DbSession):
    retry_after = login_throttle.seconds_until_allowed(data.username)
    if retry_after:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many failed login attempts. Try again later.",
            headers={"Retry-After": str(retry_after)},
        )

    result = await db.execute(select(User).where(User.username == data.username))
    user: User | None = result.scalar_one_or_none()

    if user is None:
        spend_password_verification_time()
        raise _bad_credentials(data.username)
    if not verify_password(data.password, user.hashed_password):
        raise _bad_credentials(data.username)
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated",
        )

    login_throttle.record_success(data.username)
    user.last_login_at = datetime.now(timezone.utc)
    await db.commit()
    return _token_response(user)


@router.get("/me", response_model=UserResponse)
async def me(current_user: User = CurrentAccount):
    return current_user


@router.get("/favorites", response_model=FavoritesResponse)
async def get_favorites(current_user: User = CurrentAccount):
    return FavoritesResponse(favorites=current_user.favorites or [])


@router.put("/favorites", response_model=FavoritesResponse)
async def set_favorites(
    data: FavoritesUpdateRequest,
    db: DbSession,
    current_user: User = CurrentAccount,
):
    current_user.favorites = data.favorites
    await db.commit()
    await db.refresh(current_user)
    return FavoritesResponse(favorites=current_user.favorites)


@router.post("/change-password", response_model=TokenResponse)
async def change_password(
    data: ChangePasswordRequest,
    db: DbSession,
    current_user: User = CurrentAccount,
):
    """Works even when must_change_password=True. Returns a fresh token with the flag cleared."""
    if not verify_password(data.current_password, current_user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect",
        )
    current_user.hashed_password = hash_password(data.new_password)
    current_user.must_change_password = False
    await db.commit()
    await db.refresh(current_user)
    return _token_response(current_user)
