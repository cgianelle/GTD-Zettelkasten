from typing import Optional

from fastapi import APIRouter, Depends

from app.dependencies import CurrentUser, DbSession, get_current_active_user
from app.enums import WaitingForStatus
from app.models.waiting_for import WaitingFor
from app.schemas.waiting_for import WaitingForCreate, WaitingForResponse, WaitingForUpdate
from app.services.crud import apply_patch, get_owned_or_404, save
from app.services.id_generator import Prefix, next_id
from app.services.lifecycle import set_status
from app.services.query_filters import owned_by, with_array_member, with_status

router = APIRouter(prefix="/waiting-for", tags=["waiting-for"], dependencies=[Depends(get_current_active_user)])

LABEL = "Waiting-for"


@router.get("", response_model=list[WaitingForResponse])
async def list_waiting_for(
    db: DbSession,
    current_user: CurrentUser,
    status: Optional[WaitingForStatus] = None,
    project_id: Optional[str] = None,
    tag: Optional[str] = None,
    include_resolved: bool = False,
):
    q = owned_by(WaitingFor, current_user)
    q = with_status(q, WaitingFor, status, None if include_resolved else WaitingForStatus.open)
    q = with_array_member(q, WaitingFor.project_ids, project_id)
    q = with_array_member(q, WaitingFor.tags, tag)
    q = q.order_by(WaitingFor.created_at.desc())
    return (await db.execute(q)).scalars().all()


@router.post("", response_model=WaitingForResponse, status_code=201)
async def create_waiting_for(data: WaitingForCreate, db: DbSession, current_user: CurrentUser):
    wf = WaitingFor(id=await next_id(Prefix.WAITING_FOR, db), owner_id=current_user.id, **data.model_dump())
    set_status(wf, data.status)
    db.add(wf)
    return await save(db, wf)


@router.get("/{wf_id}", response_model=WaitingForResponse)
async def get_waiting_for(wf_id: str, db: DbSession, current_user: CurrentUser):
    return await get_owned_or_404(db, WaitingFor, wf_id, current_user, LABEL)


@router.patch("/{wf_id}", response_model=WaitingForResponse)
async def update_waiting_for(wf_id: str, data: WaitingForUpdate, db: DbSession, current_user: CurrentUser):
    wf = await get_owned_or_404(db, WaitingFor, wf_id, current_user, LABEL)
    apply_patch(wf, data)
    return await save(db, wf)


@router.delete("/{wf_id}", status_code=204)
async def remove_waiting_for(wf_id: str, db: DbSession, current_user: CurrentUser):
    wf = await get_owned_or_404(db, WaitingFor, wf_id, current_user, LABEL)
    set_status(wf, WaitingForStatus.removed)
    await db.commit()


@router.post("/{wf_id}/resolve", response_model=WaitingForResponse)
async def resolve_waiting_for(wf_id: str, db: DbSession, current_user: CurrentUser):
    wf = await get_owned_or_404(db, WaitingFor, wf_id, current_user, LABEL)
    set_status(wf, WaitingForStatus.received)
    return await save(db, wf)
