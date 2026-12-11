from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.dependencies import get_current_active_user, get_db
from app.models.inbox import Inbox
from app.models.user import User
from app.schemas.inbox import InboxCreate, InboxResponse, InboxUpdate
from app.services.id_generator import next_id

router = APIRouter(prefix="/inbox", tags=["inbox"], dependencies=[Depends(get_current_active_user)])


@router.get("", response_model=list[InboxResponse])
async def list_inbox(
    include_processed: bool = False,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    q = select(Inbox).where(Inbox.owner_id == current_user.id)
    if not include_processed:
        q = q.where(Inbox.status == "open")
    q = q.order_by(Inbox.created_at.desc())
    result = await db.execute(q)
    return result.scalars().all()


@router.post("", response_model=InboxResponse, status_code=201)
async def create_inbox(
    data: InboxCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    entity_id = await next_id("i", db)
    item = Inbox(id=entity_id, owner_id=current_user.id, **data.model_dump())
    db.add(item)
    await db.commit()
    await db.refresh(item)
    return item


@router.get("/{item_id}", response_model=InboxResponse)
async def get_inbox(
    item_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    item = await db.get(Inbox, item_id)
    if not item or item.owner_id != current_user.id:
        raise HTTPException(status_code=404, detail="Inbox item not found")
    return item


@router.patch("/{item_id}", response_model=InboxResponse)
async def update_inbox(
    item_id: str,
    data: InboxUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    item = await db.get(Inbox, item_id)
    if not item or item.owner_id != current_user.id:
        raise HTTPException(status_code=404, detail="Inbox item not found")
    for field, value in data.model_dump(exclude_none=True).items():
        setattr(item, field, value)
    await db.commit()
    await db.refresh(item)
    return item


@router.post("/{item_id}/process", response_model=InboxResponse)
async def process_inbox(
    item_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    item = await db.get(Inbox, item_id)
    if not item or item.owner_id != current_user.id:
        raise HTTPException(status_code=404, detail="Inbox item not found")
    item.status = "processed"
    item.processed_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(item)
    return item


@router.delete("/{item_id}", status_code=204)
async def remove_inbox(
    item_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    item = await db.get(Inbox, item_id)
    if not item or item.owner_id != current_user.id:
        raise HTTPException(status_code=404, detail="Inbox item not found")
    item.status = "removed"
    await db.commit()
