from fastapi import APIRouter, Depends
from sqlalchemy import func, select

from app.dependencies import CurrentUser, DbSession, get_current_active_user
from app.enums import ActionStatus, AgendaStatus, InboxStatus, SomedayStatus, WaitingForStatus
from app.models.agenda import Agenda
from app.models.inbox import Inbox
from app.models.next_action import NextAction
from app.models.note import Note
from app.models.project import Project
from app.models.someday import Someday
from app.models.waiting_for import WaitingFor
from app.schemas.summary import SummaryResponse

router = APIRouter(prefix="/summary", tags=["summary"], dependencies=[Depends(get_current_active_user)])


def _count(model, owner_id: int, *conditions):
    return (
        select(func.count())
        .select_from(model)
        .where(model.owner_id == owner_id, *conditions)
        .scalar_subquery()
    )


@router.get("", response_model=SummaryResponse)
async def get_summary(db: DbSession, current_user: CurrentUser):
    uid = current_user.id
    # One statement on one connection: an AsyncSession must not be used by concurrent tasks.
    row = (
        await db.execute(
            select(
                _count(Inbox, uid, Inbox.status == InboxStatus.open).label("inbox_open"),
                _count(NextAction, uid, NextAction.status == ActionStatus.open).label("actions_open"),
                _count(WaitingFor, uid, WaitingFor.status == WaitingForStatus.open).label("waiting_for_open"),
                _count(Project, uid, Project.archived_at.is_(None)).label("projects_active"),
                _count(Someday, uid, Someday.status == SomedayStatus.active).label("someday_active"),
                _count(Agenda, uid, Agenda.status == AgendaStatus.open).label("agenda_open"),
                _count(Note, uid).label("notes_total"),
            )
        )
    ).one()
    return SummaryResponse(**row._asdict())
