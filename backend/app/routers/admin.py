import secrets

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError

from app.dependencies import AdminUser, DbSession, get_current_admin_user
from app.models.user import User
from app.schemas.user import (
    UserCreateRequest,
    UserResponse,
    UserUpdateRequest,
    UserWithTemporaryPassword,
)
from app.services.auth import hash_password

router = APIRouter(
    prefix="/admin/users",
    tags=["admin"],
    dependencies=[Depends(get_current_admin_user)],
)

TEMPORARY_PASSWORD_BYTES = 12


def _new_temporary_password() -> str:
    return secrets.token_urlsafe(TEMPORARY_PASSWORD_BYTES)


def _with_temporary_password(user: User, password: str) -> UserWithTemporaryPassword:
    return UserWithTemporaryPassword(**UserResponse.model_validate(user).model_dump(), temporary_password=password)


async def _get_user_or_404(db: DbSession, user_id: int) -> User:
    user = await db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user


async def _count_active_admins(db: DbSession) -> int:
    return (
        await db.execute(select(func.count()).select_from(User).where(User.is_admin, User.is_active))
    ).scalar_one()


async def _ensure_admin_access_survives(db: DbSession, actor: User, target: User, action: str) -> None:
    """Block changes that would lock administrators out (self-removal or removing the last admin)."""
    if target.id == actor.id:
        raise HTTPException(status_code=409, detail=f"You cannot {action} your own account")
    if target.is_admin and target.is_active and await _count_active_admins(db) <= 1:
        raise HTTPException(status_code=409, detail=f"Cannot {action} the last active administrator")


@router.get("", response_model=list[UserResponse])
async def list_users(db: DbSession):
    return (await db.execute(select(User).order_by(User.id))).scalars().all()


@router.post("", response_model=UserWithTemporaryPassword, status_code=201)
async def create_user(data: UserCreateRequest, db: DbSession):
    existing = await db.execute(select(User).where(User.username == data.username))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Username already exists")
    password = _new_temporary_password()
    user = User(
        username=data.username,
        hashed_password=hash_password(password),
        is_admin=data.is_admin,
        is_active=True,
        must_change_password=True,
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return _with_temporary_password(user, password)


@router.get("/{user_id}", response_model=UserResponse)
async def get_user(user_id: int, db: DbSession):
    return await _get_user_or_404(db, user_id)


@router.patch("/{user_id}", response_model=UserResponse)
async def update_user(user_id: int, data: UserUpdateRequest, db: DbSession, actor: AdminUser):
    user = await _get_user_or_404(db, user_id)
    if data.username is not None:
        conflict = await db.execute(
            select(User).where(User.username == data.username, User.id != user_id)
        )
        if conflict.scalar_one_or_none():
            raise HTTPException(status_code=409, detail="Username already exists")
        user.username = data.username
    if data.is_admin is False and user.is_admin:
        await _ensure_admin_access_survives(db, actor, user, "remove admin rights from")
    if data.is_active is False and user.is_active:
        await _ensure_admin_access_survives(db, actor, user, "deactivate")
    if data.is_admin is not None:
        user.is_admin = data.is_admin
    if data.is_active is not None:
        user.is_active = data.is_active
    await db.commit()
    await db.refresh(user)
    return user


@router.post("/{user_id}/reset-password", response_model=UserWithTemporaryPassword)
async def reset_password(user_id: int, db: DbSession):
    user = await _get_user_or_404(db, user_id)
    if not user.is_active:
        raise HTTPException(status_code=409, detail="Reactivate the user before resetting the password")
    password = _new_temporary_password()
    user.hashed_password = hash_password(password)
    user.must_change_password = True
    await db.commit()
    await db.refresh(user)
    return _with_temporary_password(user, password)


@router.post("/{user_id}/deactivate", response_model=UserResponse)
async def deactivate_user(user_id: int, db: DbSession, actor: AdminUser):
    user = await _get_user_or_404(db, user_id)
    if user.is_active:
        await _ensure_admin_access_survives(db, actor, user, "deactivate")
    user.is_active = False
    await db.commit()
    await db.refresh(user)
    return user


@router.post("/{user_id}/reactivate", response_model=UserResponse)
async def reactivate_user(user_id: int, db: DbSession):
    user = await _get_user_or_404(db, user_id)
    user.is_active = True
    await db.commit()
    await db.refresh(user)
    return user


@router.delete("/{user_id}", status_code=204)
async def delete_user(user_id: int, db: DbSession, actor: AdminUser):
    """Hard delete. Refused with 409 while the user still owns data; deactivate instead."""
    user = await _get_user_or_404(db, user_id)
    await _ensure_admin_access_survives(db, actor, user, "delete")
    try:
        await db.delete(user)
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(
            status_code=409,
            detail="User owns data and cannot be deleted; deactivate the account instead",
        ) from None
