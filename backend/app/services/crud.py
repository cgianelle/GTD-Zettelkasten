"""Small helpers shared by the entity routers: owner-scoped lookup, PATCH application, persistence."""
from typing import Any, TypeVar

from fastapi import HTTPException
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import User
from app.services.lifecycle import set_status

T = TypeVar("T")


async def get_owned_or_404(db: AsyncSession, model: type[T], entity_id: str, user: User, label: str) -> T:
    """Load ``model`` by primary key, or 404 when it does not exist or belongs to someone else.

    Tenant isolation lives here: a foreign row is indistinguishable from a missing one.
    """
    entity = await db.get(model, entity_id)
    if entity is None or entity.owner_id != user.id:  # type: ignore[attr-defined]
        raise HTTPException(status_code=404, detail=f"{label} not found")
    return entity


def apply_patch(entity: Any, patch: BaseModel) -> None:
    """Apply only the fields the client sent. Explicit ``null`` clears nullable columns."""
    for field, value in patch.model_dump(exclude_unset=True).items():
        if field == "status":
            set_status(entity, value)
        else:
            setattr(entity, field, value)


async def save(db: AsyncSession, entity: Any) -> Any:
    await db.commit()
    await db.refresh(entity)
    return entity
