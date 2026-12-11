from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.dependencies import get_current_active_user, get_db
from app.models.agenda import Agenda
from app.models.user import User
from app.schemas.agenda import AgendaCreate, AgendaResponse, AgendaUpdate
from app.services.id_generator import next_id

router = APIRouter(prefix="/agenda", tags=["agenda"], dependencies=[Depends(get_current_active_user)])


@router.get("", response_model=list[AgendaResponse])
async def list_agenda(
    project_id: Optional[str] = None,
    status: Optional[str] = "open",
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    q = select(Agenda).where(Agenda.owner_id == current_user.id)
    if project_id:
        q = q.where(Agenda.project_id == project_id)
    if status and status != "all":
        q = q.where(Agenda.status == status)
    q = q.order_by(Agenda.date.desc().nullslast(), Agenda.created_at.desc())
    result = await db.execute(q)
    return result.scalars().all()


@router.post("", response_model=AgendaResponse, status_code=201)
async def create_agenda_item(
    data: AgendaCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    entity_id = await next_id("ag", db)
    item = Agenda(id=entity_id, owner_id=current_user.id, **data.model_dump())
    db.add(item)
    await db.commit()
    await db.refresh(item)
    return item


@router.get("/{agenda_id}", response_model=AgendaResponse)
async def get_agenda_item(
    agenda_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    item = await db.get(Agenda, agenda_id)
    if not item or item.owner_id != current_user.id:
        raise HTTPException(status_code=404, detail="Agenda item not found")
    return item


@router.patch("/{agenda_id}", response_model=AgendaResponse)
async def update_agenda_item(
    agenda_id: str,
    data: AgendaUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    item = await db.get(Agenda, agenda_id)
    if not item or item.owner_id != current_user.id:
        raise HTTPException(status_code=404, detail="Agenda item not found")
    for field, value in data.model_dump(exclude_none=True).items():
        setattr(item, field, value)
    await db.commit()
    await db.refresh(item)
    return item


@router.post("/{agenda_id}/complete", response_model=AgendaResponse)
async def complete_agenda_item(
    agenda_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    item = await db.get(Agenda, agenda_id)
    if not item or item.owner_id != current_user.id:
        raise HTTPException(status_code=404, detail="Agenda item not found")
    if item.status == "completed":
        raise HTTPException(status_code=400, detail="Agenda item already completed")
    item.status = "completed"
    item.completed_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(item)
    return item


@router.post("/{agenda_id}/reopen", response_model=AgendaResponse)
async def reopen_agenda_item(
    agenda_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    item = await db.get(Agenda, agenda_id)
    if not item or item.owner_id != current_user.id:
        raise HTTPException(status_code=404, detail="Agenda item not found")
    item.status = "open"
    item.completed_at = None
    await db.commit()
    await db.refresh(item)
    return item
