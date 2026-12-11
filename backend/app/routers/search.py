from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import or_, select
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

router = APIRouter(prefix="/search", tags=["search"], dependencies=[Depends(get_current_active_user)])


class SearchResult(BaseModel):
    id: str
    entity_type: str
    title: str
    status: str


@router.get("", response_model=list[SearchResult])
async def search(
    q: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    pattern = f"%{q}%"
    results: list[SearchResult] = []

    def base_q(model, *text_filters):
        return select(model).where(model.owner_id == current_user.id).where(or_(*text_filters))

    # Projects
    for p in (await db.execute(
        base_q(Project, Project.objective.ilike(pattern), Project.id.ilike(pattern), Project.name.ilike(pattern))
        .where(Project.archived_at.is_(None))
    )).scalars():
        results.append(SearchResult(id=p.id, entity_type=p.item_type, title=p.objective, status=p.status))

    # Next actions
    for a in (await db.execute(
        base_q(NextAction, NextAction.description.ilike(pattern)).where(NextAction.status == "open")
    )).scalars():
        results.append(SearchResult(id=a.id, entity_type="action", title=a.description, status=a.status))

    # Waiting for
    for w in (await db.execute(
        base_q(WaitingFor, WaitingFor.description.ilike(pattern)).where(WaitingFor.status == "open")
    )).scalars():
        results.append(SearchResult(id=w.id, entity_type="waiting_for", title=w.description, status=w.status))

    # Notes
    for n in (await db.execute(base_q(Note, Note.details.ilike(pattern)))).scalars():
        results.append(SearchResult(id=n.id, entity_type="note", title=n.details[:80], status="active"))

    # Someday
    for s in (await db.execute(
        base_q(Someday, Someday.objective.ilike(pattern)).where(Someday.status == "active")
    )).scalars():
        results.append(SearchResult(id=s.id, entity_type="someday", title=s.objective, status=s.status))

    # Inbox
    for i in (await db.execute(
        base_q(Inbox, Inbox.content.ilike(pattern)).where(Inbox.status == "open")
    )).scalars():
        results.append(SearchResult(id=i.id, entity_type="inbox", title=i.content, status=i.status))

    # Agenda
    agenda_q = (
        select(Agenda)
        .where(Agenda.owner_id == current_user.id)
        .where(or_(Agenda.topic.ilike(pattern), Agenda.notes.ilike(pattern)))
    )
    for ag in (await db.execute(agenda_q)).scalars():
        results.append(SearchResult(id=ag.id, entity_type="agenda", title=ag.topic, status=ag.status))

    return results
