from fastapi import APIRouter, Depends
from sqlalchemy import or_

from app.dependencies import CurrentUser, DbSession, get_current_active_user
from app.enums import ActionStatus, InboxStatus, SomedayStatus, WaitingForStatus
from app.models.agenda import Agenda
from app.models.inbox import Inbox
from app.models.next_action import NextAction
from app.models.note import Note
from app.models.project import Project
from app.models.someday import Someday
from app.models.waiting_for import WaitingFor
from app.schemas.search import SearchResult
from app.services.query_filters import escape_like, owned_by

router = APIRouter(prefix="/search", tags=["search"], dependencies=[Depends(get_current_active_user)])

LIKE_ESCAPE = "\\"
NOTE_TITLE_MAX = 80


def _matching(user, model, pattern: str, *columns):
    """Owner-scoped query for rows where any of ``columns`` contains ``pattern`` (case-insensitive)."""
    return owned_by(model, user).where(or_(*(c.ilike(pattern, escape=LIKE_ESCAPE) for c in columns)))


@router.get("", response_model=list[SearchResult])
async def search(q: str, db: DbSession, current_user: CurrentUser):
    pattern = f"%{escape_like(q)}%"
    results: list[SearchResult] = []

    async def collect(query, entity_type, title, status):
        for row in (await db.execute(query)).scalars():
            kind = entity_type(row) if callable(entity_type) else entity_type
            results.append(SearchResult(id=row.id, entity_type=kind, title=title(row), status=status(row)))

    await collect(
        _matching(current_user, Project, pattern, Project.objective, Project.id, Project.name)
        .where(Project.archived_at.is_(None)),
        lambda p: p.item_type, lambda p: p.objective, lambda p: p.status,
    )
    await collect(
        _matching(current_user, NextAction, pattern, NextAction.description)
        .where(NextAction.status == ActionStatus.open),
        "action", lambda a: a.description, lambda a: a.status,
    )
    await collect(
        _matching(current_user, WaitingFor, pattern, WaitingFor.description)
        .where(WaitingFor.status == WaitingForStatus.open),
        "waiting_for", lambda w: w.description, lambda w: w.status,
    )
    await collect(
        _matching(current_user, Note, pattern, Note.details),
        "note", lambda n: n.details[:NOTE_TITLE_MAX], lambda n: "active",
    )
    await collect(
        _matching(current_user, Someday, pattern, Someday.objective).where(Someday.status == SomedayStatus.active),
        "someday", lambda s: s.objective, lambda s: s.status,
    )
    await collect(
        _matching(current_user, Inbox, pattern, Inbox.content).where(Inbox.status == InboxStatus.open),
        "inbox", lambda i: i.content, lambda i: i.status,
    )
    await collect(
        _matching(current_user, Agenda, pattern, Agenda.topic, Agenda.notes),
        "agenda", lambda ag: ag.topic, lambda ag: ag.status,
    )
    return results
