from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.dependencies import get_current_user, get_db
from app.models.user import User
from app.schemas.user import (
    ChangePasswordRequest,
    FavoritesResponse,
    FavoritesUpdateRequest,
    LoginRequest,
    TokenResponse,
    UserResponse,
)
from app.services.auth import create_access_token, hash_password, verify_password

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/login", response_model=TokenResponse)
async def login(data: LoginRequest, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.username == data.username))
    user: User | None = result.scalar_one_or_none()

    if user is None or not verify_password(data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated",
        )

    user.last_login_at = datetime.now(timezone.utc)
    await db.commit()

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


@router.get("/me", response_model=UserResponse)
async def me(current_user: User = Depends(get_current_user)):
    return current_user


@router.get("/favorites", response_model=FavoritesResponse)
async def get_favorites(current_user: User = Depends(get_current_user)):
    return FavoritesResponse(favorites=current_user.favorites or [])


@router.put("/favorites", response_model=FavoritesResponse)
async def set_favorites(
    data: FavoritesUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    current_user.favorites = data.favorites
    await db.commit()
    await db.refresh(current_user)
    return FavoritesResponse(favorites=current_user.favorites)


@router.post("/change-password", response_model=TokenResponse)
async def change_password(
    data: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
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

    token = create_access_token(
        subject=current_user.id,
        username=current_user.username,
        is_admin=current_user.is_admin,
        must_change_password=False,
    )
    return TokenResponse(
        access_token=token,
        token_type="bearer",
        must_change_password=False,
    )
