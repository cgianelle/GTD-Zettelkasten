from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.dependencies import get_current_active_user, get_db
from app.models.someday import Someday
from app.models.user import User
from app.schemas.someday import SomedayCreate, SomedayResponse, SomedayUpdate
from app.services.id_generator import next_id

router = APIRouter(prefix="/someday", tags=["someday"], dependencies=[Depends(get_current_active_user)])


@router.get("", response_model=list[SomedayResponse])
async def list_someday(
    include_inactive: bool = False,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    q = select(Someday).where(Someday.owner_id == current_user.id)
    if not include_inactive:
        q = q.where(Someday.status == "active")
    q = q.order_by(Someday.created_at.desc())
    result = await db.execute(q)
    return result.scalars().all()


@router.post("", response_model=SomedayResponse, status_code=201)
async def create_someday(
    data: SomedayCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    entity_id = await next_id("s", db)
    item = Someday(id=entity_id, owner_id=current_user.id, **data.model_dump())
    db.add(item)
    await db.commit()
    await db.refresh(item)
    return item


@router.get("/{item_id}", response_model=SomedayResponse)
async def get_someday(
    item_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    item = await db.get(Someday, item_id)
    if not item or item.owner_id != current_user.id:
        raise HTTPException(status_code=404, detail="Someday item not found")
    return item


@router.patch("/{item_id}", response_model=SomedayResponse)
async def update_someday(
    item_id: str,
    data: SomedayUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    item = await db.get(Someday, item_id)
    if not item or item.owner_id != current_user.id:
        raise HTTPException(status_code=404, detail="Someday item not found")
    for field, value in data.model_dump(exclude_none=True).items():
        setattr(item, field, value)
    await db.commit()
    await db.refresh(item)
    return item


@router.delete("/{item_id}", status_code=204)
async def remove_someday(
    item_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    item = await db.get(Someday, item_id)
    if not item or item.owner_id != current_user.id:
        raise HTTPException(status_code=404, detail="Someday item not found")
    item.status = "removed"
    await db.commit()


@router.post("/{item_id}/promote", response_model=SomedayResponse)
async def promote_someday(
    item_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    item = await db.get(Someday, item_id)
    if not item or item.owner_id != current_user.id:
        raise HTTPException(status_code=404, detail="Someday item not found")
    item.status = "promoted"
    await db.commit()
    await db.refresh(item)
    return item
