import asyncio

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.dependencies import get_current_active_user, get_db
from app.models.agenda import Agenda
from app.models.inbox import Inbox
from app.models.next_action import NextAction
from app.models.note import Note
from app.models.project import Project
from app.models.someday import Someday
from app.models.user import User
from app.models.waiting_for import WaitingFor
from app.schemas.summary import SummaryResponse

router = APIRouter(prefix="/summary", tags=["summary"])


@router.get("", response_model=SummaryResponse)
async def get_summary(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    uid = current_user.id

    async def count(q):
        return (await db.execute(q)).scalar_one()

    (
        inbox_open,
        actions_open,
        waiting_for_open,
        projects_active,
        someday_active,
        agenda_open,
        notes_total,
    ) = await asyncio.gather(
        count(select(func.count()).select_from(Inbox).where(Inbox.owner_id == uid, Inbox.status == "open")),
        count(select(func.count()).select_from(NextAction).where(NextAction.owner_id == uid, NextAction.status == "open")),
        count(select(func.count()).select_from(WaitingFor).where(WaitingFor.owner_id == uid, WaitingFor.status == "open")),
        count(select(func.count()).select_from(Project).where(Project.owner_id == uid, Project.archived_at.is_(None))),
        count(select(func.count()).select_from(Someday).where(Someday.owner_id == uid, Someday.status == "active")),
        count(select(func.count()).select_from(Agenda).where(Agenda.owner_id == uid, Agenda.status == "open")),
        count(select(func.count()).select_from(Note).where(Note.owner_id == uid)),
    )

    return SummaryResponse(
        inbox_open=inbox_open,
        actions_open=actions_open,
        waiting_for_open=waiting_for_open,
        projects_active=projects_active,
        someday_active=someday_active,
        agenda_open=agenda_open,
        notes_total=notes_total,
    )
