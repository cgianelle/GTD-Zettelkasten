from typing import Optional

from fastapi import APIRouter, Depends

from app.dependencies import CurrentUser, DbSession, get_current_active_user
from app.enums import ActionStatus
from app.models.next_action import NextAction
from app.schemas.next_action import NextActionCreate, NextActionResponse, NextActionUpdate
from app.services.crud import apply_patch, get_owned_or_404, save
from app.services.id_generator import Prefix, next_id
from app.services.lifecycle import set_status
from app.services.query_filters import owned_by, with_array_member, with_status

router = APIRouter(prefix="/actions", tags=["actions"], dependencies=[Depends(get_current_active_user)])

LABEL = "Action"


@router.get("", response_model=list[NextActionResponse])
async def list_actions(
    db: DbSession,
    current_user: CurrentUser,
    status: Optional[ActionStatus] = None,
    project_id: Optional[str] = None,
    tag: Optional[str] = None,
    include_done: bool = False,
):
    q = owned_by(NextAction, current_user)
    q = with_status(q, NextAction, status, None if include_done else ActionStatus.open)
    q = with_array_member(q, NextAction.project_ids, project_id)
    q = with_array_member(q, NextAction.tags, tag)
    q = q.order_by(NextAction.deadline.asc().nulls_last(), NextAction.created_at.desc())
    return (await db.execute(q)).scalars().all()


@router.post("", response_model=NextActionResponse, status_code=201)
async def create_action(data: NextActionCreate, db: DbSession, current_user: CurrentUser):
    action = NextAction(id=await next_id(Prefix.ACTION, db), owner_id=current_user.id, **data.model_dump())
    set_status(action, data.status)
    db.add(action)
    return await save(db, action)


@router.get("/{action_id}", response_model=NextActionResponse)
async def get_action(action_id: str, db: DbSession, current_user: CurrentUser):
    return await get_owned_or_404(db, NextAction, action_id, current_user, LABEL)


@router.patch("/{action_id}", response_model=NextActionResponse)
async def update_action(action_id: str, data: NextActionUpdate, db: DbSession, current_user: CurrentUser):
    action = await get_owned_or_404(db, NextAction, action_id, current_user, LABEL)
    apply_patch(action, data)
    return await save(db, action)


@router.delete("/{action_id}", status_code=204)
async def remove_action(action_id: str, db: DbSession, current_user: CurrentUser):
    action = await get_owned_or_404(db, NextAction, action_id, current_user, LABEL)
    set_status(action, ActionStatus.removed)
    await db.commit()


@router.post("/{action_id}/complete", response_model=NextActionResponse)
async def complete_action(action_id: str, db: DbSession, current_user: CurrentUser):
    action = await get_owned_or_404(db, NextAction, action_id, current_user, LABEL)
    set_status(action, ActionStatus.completed)
    return await save(db, action)
