from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import any_, literal, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.dependencies import get_current_active_user, get_db
from app.models.user import User
from app.models.waiting_for import WaitingFor
from app.schemas.waiting_for import WaitingForCreate, WaitingForResponse, WaitingForUpdate
from app.services.id_generator import next_id

router = APIRouter(prefix="/waiting-for", tags=["waiting-for"], dependencies=[Depends(get_current_active_user)])


@router.get("", response_model=list[WaitingForResponse])
async def list_waiting_for(
    status: Optional[str] = None,
    project_id: Optional[str] = None,
    tag: Optional[str] = None,
    include_resolved: bool = False,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    q = select(WaitingFor).where(WaitingFor.owner_id == current_user.id)
    if status:
        q = q.where(WaitingFor.status == status)
    elif not include_resolved:
        q = q.where(WaitingFor.status == "open")
    if project_id:
        q = q.where(literal(project_id) == any_(WaitingFor.project_ids))
    if tag:
        q = q.where(literal(tag) == any_(WaitingFor.tags))
    q = q.order_by(WaitingFor.created_at.desc())
    result = await db.execute(q)
    return result.scalars().all()


@router.post("", response_model=WaitingForResponse, status_code=201)
async def create_waiting_for(
    data: WaitingForCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    entity_id = await next_id("w", db)
    wf = WaitingFor(id=entity_id, owner_id=current_user.id, **data.model_dump())
    db.add(wf)
    await db.commit()
    await db.refresh(wf)
    return wf


@router.get("/{wf_id}", response_model=WaitingForResponse)
async def get_waiting_for(
    wf_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    wf = await db.get(WaitingFor, wf_id)
    if not wf or wf.owner_id != current_user.id:
        raise HTTPException(status_code=404, detail="Waiting-for not found")
    return wf


@router.patch("/{wf_id}", response_model=WaitingForResponse)
async def update_waiting_for(
    wf_id: str,
    data: WaitingForUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    wf = await db.get(WaitingFor, wf_id)
    if not wf or wf.owner_id != current_user.id:
        raise HTTPException(status_code=404, detail="Waiting-for not found")
    for field, value in data.model_dump(exclude_none=True).items():
        setattr(wf, field, value)
    await db.commit()
    await db.refresh(wf)
    return wf


@router.delete("/{wf_id}", status_code=204)
async def remove_waiting_for(
    wf_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    wf = await db.get(WaitingFor, wf_id)
    if not wf or wf.owner_id != current_user.id:
        raise HTTPException(status_code=404, detail="Waiting-for not found")
    wf.status = "removed"
    await db.commit()


@router.post("/{wf_id}/resolve", response_model=WaitingForResponse)
async def resolve_waiting_for(
    wf_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    wf = await db.get(WaitingFor, wf_id)
    if not wf or wf.owner_id != current_user.id:
        raise HTTPException(status_code=404, detail="Waiting-for not found")
    wf.status = "received"
    wf.resolved_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(wf)
    return wf
