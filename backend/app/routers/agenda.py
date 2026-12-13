from typing import Optional

from fastapi import APIRouter, Depends, HTTPException

from app.dependencies import CurrentUser, DbSession, get_current_active_user
from app.enums import AgendaStatus
from app.models.agenda import Agenda
from app.schemas.agenda import AgendaCreate, AgendaResponse, AgendaUpdate
from app.services.crud import apply_patch, get_owned_or_404, save
from app.services.id_generator import Prefix, next_id
from app.services.lifecycle import set_status
from app.services.query_filters import owned_by

router = APIRouter(prefix="/agenda", tags=["agenda"], dependencies=[Depends(get_current_active_user)])

LABEL = "Agenda item"
ALL_STATUSES = "all"


@router.get("", response_model=list[AgendaResponse])
async def list_agenda(
    db: DbSession,
    current_user: CurrentUser,
    project_id: Optional[str] = None,
    status: Optional[str] = AgendaStatus.open,
):
    q = owned_by(Agenda, current_user)
    if project_id:
        q = q.where(Agenda.project_id == project_id)
    if status and status != ALL_STATUSES:
        q = q.where(Agenda.status == status)
    q = q.order_by(Agenda.date.desc().nullslast(), Agenda.created_at.desc())
    return (await db.execute(q)).scalars().all()


@router.post("", response_model=AgendaResponse, status_code=201)
async def create_agenda_item(data: AgendaCreate, db: DbSession, current_user: CurrentUser):
    item = Agenda(id=await next_id(Prefix.AGENDA, db), owner_id=current_user.id, **data.model_dump())
    db.add(item)
    return await save(db, item)


@router.get("/{agenda_id}", response_model=AgendaResponse)
async def get_agenda_item(agenda_id: str, db: DbSession, current_user: CurrentUser):
    return await get_owned_or_404(db, Agenda, agenda_id, current_user, LABEL)


@router.patch("/{agenda_id}", response_model=AgendaResponse)
async def update_agenda_item(agenda_id: str, data: AgendaUpdate, db: DbSession, current_user: CurrentUser):
    item = await get_owned_or_404(db, Agenda, agenda_id, current_user, LABEL)
    apply_patch(item, data)
    return await save(db, item)


@router.post("/{agenda_id}/complete", response_model=AgendaResponse)
async def complete_agenda_item(agenda_id: str, db: DbSession, current_user: CurrentUser):
    item = await get_owned_or_404(db, Agenda, agenda_id, current_user, LABEL)
    if item.status == AgendaStatus.completed:
        raise HTTPException(status_code=400, detail="Agenda item already completed")
    set_status(item, AgendaStatus.completed)
    return await save(db, item)


@router.post("/{agenda_id}/reopen", response_model=AgendaResponse)
async def reopen_agenda_item(agenda_id: str, db: DbSession, current_user: CurrentUser):
    item = await get_owned_or_404(db, Agenda, agenda_id, current_user, LABEL)
    set_status(item, AgendaStatus.open)
    return await save(db, item)
