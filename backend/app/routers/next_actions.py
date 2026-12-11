from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import any_, literal, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.dependencies import get_current_active_user, get_db
from app.models.next_action import NextAction
from app.models.user import User
from app.schemas.next_action import NextActionCreate, NextActionResponse, NextActionUpdate
from app.services.id_generator import next_id

router = APIRouter(prefix="/actions", tags=["actions"], dependencies=[Depends(get_current_active_user)])


@router.get("", response_model=list[NextActionResponse])
async def list_actions(
    status: Optional[str] = None,
    project_id: Optional[str] = None,
    tag: Optional[str] = None,
    include_done: bool = False,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    q = select(NextAction).where(NextAction.owner_id == current_user.id)
    if status:
        q = q.where(NextAction.status == status)
    elif not include_done:
        q = q.where(NextAction.status == "open")
    if project_id:
        q = q.where(literal(project_id) == any_(NextAction.project_ids))
    if tag:
        q = q.where(literal(tag) == any_(NextAction.tags))
    q = q.order_by(NextAction.deadline.asc().nulls_last(), NextAction.created_at.desc())
    result = await db.execute(q)
    return result.scalars().all()


@router.post("", response_model=NextActionResponse, status_code=201)
async def create_action(
    data: NextActionCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    entity_id = await next_id("a", db)
    action = NextAction(id=entity_id, owner_id=current_user.id, **data.model_dump())
    db.add(action)
    await db.commit()
    await db.refresh(action)
    return action


@router.get("/{action_id}", response_model=NextActionResponse)
async def get_action(
    action_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    action = await db.get(NextAction, action_id)
    if not action or action.owner_id != current_user.id:
        raise HTTPException(status_code=404, detail="Action not found")
    return action


@router.patch("/{action_id}", response_model=NextActionResponse)
async def update_action(
    action_id: str,
    data: NextActionUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    action = await db.get(NextAction, action_id)
    if not action or action.owner_id != current_user.id:
        raise HTTPException(status_code=404, detail="Action not found")
    for field, value in data.model_dump(exclude_none=True).items():
        setattr(action, field, value)
    await db.commit()
    await db.refresh(action)
    return action


@router.delete("/{action_id}", status_code=204)
async def remove_action(
    action_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    action = await db.get(NextAction, action_id)
    if not action or action.owner_id != current_user.id:
        raise HTTPException(status_code=404, detail="Action not found")
    action.status = "removed"
    await db.commit()


@router.post("/{action_id}/complete", response_model=NextActionResponse)
async def complete_action(
    action_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    action = await db.get(NextAction, action_id)
    if not action or action.owner_id != current_user.id:
        raise HTTPException(status_code=404, detail="Action not found")
    action.status = "completed"
    action.completed_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(action)
    return action
