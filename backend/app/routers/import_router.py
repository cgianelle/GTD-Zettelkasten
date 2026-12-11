"""
Import endpoint: accepts markdown files, returns a preview,
and on commit writes all items to the database.
"""
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, File, UploadFile
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.dependencies import get_current_active_user, get_db
from app.models.agenda import Agenda
from app.models.inbox import Inbox
from app.models.next_action import NextAction
from app.models.project import Project
from app.models.someday import Someday
from app.models.user import User
from app.models.waiting_for import WaitingFor
from app.services.id_generator import next_id, sync_sequences
from app.services.importer import (
    ImportPreview,
    ParsedAction,
    ParsedAgendaItem,
    ParsedInbox,
    ParsedProject,
    ParsedSomeday,
    ParsedWaitingFor,
    parse_all,
)

router = APIRouter(prefix="/import", tags=["import"], dependencies=[Depends(get_current_active_user)])


class PreviewSummary(BaseModel):
    projects: int
    actions: int
    waiting_for: int
    someday: int
    inbox: int
    agenda: int
    warnings: list[str]


class CommitResult(BaseModel):
    projects_imported: int
    projects_skipped: int
    actions_imported: int
    waiting_for_imported: int
    someday_imported: int
    inbox_imported: int
    agenda_imported: int
    warnings: list[str]


async def _read_optional(f: Optional[UploadFile]) -> Optional[str]:
    if f is None or f.filename == "":
        return None
    content = await f.read()
    return content.decode("utf-8", errors="replace")


@router.post("/preview", response_model=PreviewSummary)
async def preview_import(
    projects: Optional[UploadFile] = File(None),
    actions: Optional[UploadFile] = File(None),
    agendas: Optional[UploadFile] = File(None),
    waiting_for: Optional[UploadFile] = File(None),
    someday: Optional[UploadFile] = File(None),
    inbox: Optional[UploadFile] = File(None),
):
    files: dict[str, str] = {}
    if (c := await _read_optional(projects)):
        files["projects"] = c
    if (c := await _read_optional(actions)):
        files["actions"] = c
    if (c := await _read_optional(agendas)):
        files["agendas"] = c
    if (c := await _read_optional(waiting_for)):
        files["waiting_for"] = c
    if (c := await _read_optional(someday)):
        files["someday"] = c
    if (c := await _read_optional(inbox)):
        files["inbox"] = c

    preview: ImportPreview = parse_all(files)

    return PreviewSummary(
        projects=len(preview.projects),
        actions=len(preview.actions),
        waiting_for=len(preview.waiting_for),
        someday=len(preview.someday),
        inbox=len(preview.inbox),
        agenda=len(preview.agenda),
        warnings=preview.all_warnings,
    )


@router.post("/commit", response_model=CommitResult)
async def commit_import(
    projects: Optional[UploadFile] = File(None),
    actions: Optional[UploadFile] = File(None),
    agendas: Optional[UploadFile] = File(None),
    waiting_for: Optional[UploadFile] = File(None),
    someday: Optional[UploadFile] = File(None),
    inbox: Optional[UploadFile] = File(None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    files: dict[str, str] = {}
    if (c := await _read_optional(projects)):
        files["projects"] = c
    if (c := await _read_optional(actions)):
        files["actions"] = c
    if (c := await _read_optional(agendas)):
        files["agendas"] = c
    if (c := await _read_optional(waiting_for)):
        files["waiting_for"] = c
    if (c := await _read_optional(someday)):
        files["someday"] = c
    if (c := await _read_optional(inbox)):
        files["inbox"] = c

    preview: ImportPreview = parse_all(files)
    warnings = list(preview.all_warnings)

    existing_projects = {r[0] for r in (await db.execute(select(Project.id))).all()}

    projects_imported = 0
    projects_skipped = 0

    for p in preview.projects:
        if p.id in existing_projects:
            warnings.append(f"Skipped duplicate project {p.id}")
            projects_skipped += 1
            continue
        project = Project(
            id=p.id,
            owner_id=current_user.id,
            item_type=p.item_type,
            objective=p.objective,
            links=p.links,
            target_date=p.target_date,
            status=p.status,
            priority=p.priority,
            raci_responsible=p.raci_responsible,
            raci_consulted=p.raci_consulted,
        )
        db.add(project)
        projects_imported += 1

    await db.flush()

    actions_imported = 0
    for a in preview.actions:
        entity_id = await next_id("a", db)
        action = NextAction(
            id=entity_id,
            owner_id=current_user.id,
            project_ids=a.project_ids,
            description=a.description,
            notes=a.notes,
            delegates=a.delegates,
            deadline=a.deadline,
            status=a.status,
            completed_at=a.completed_at,
        )
        if a.created_at:
            action.created_at = a.created_at.replace(tzinfo=timezone.utc)
        db.add(action)
        actions_imported += 1

    wf_imported = 0
    for w in preview.waiting_for:
        entity_id = await next_id("w", db)
        wf = WaitingFor(
            id=entity_id,
            owner_id=current_user.id,
            project_ids=w.project_ids,
            who=w.who,
            description=w.description,
            notes=w.notes,
            status=w.status,
        )
        if w.created_at:
            wf.created_at = w.created_at.replace(tzinfo=timezone.utc)
        db.add(wf)
        wf_imported += 1

    someday_imported = 0
    for s in preview.someday:
        entity_id = await next_id("s", db)
        item = Someday(
            id=entity_id,
            owner_id=current_user.id,
            objective=s.objective,
            links=s.links,
            status="active",
        )
        if s.created_at:
            item.created_at = s.created_at.replace(tzinfo=timezone.utc)
        db.add(item)
        someday_imported += 1

    inbox_imported = 0
    for i in preview.inbox:
        entity_id = await next_id("i", db)
        item = Inbox(
            id=entity_id,
            owner_id=current_user.id,
            content=i.content,
            notes=[],
            status="open",
        )
        if i.created_at:
            item.created_at = i.created_at.replace(tzinfo=timezone.utc)
        db.add(item)
        inbox_imported += 1

    agenda_imported = 0
    for ag in preview.agenda:
        entity_id = await next_id("ag", db)
        item = Agenda(
            id=entity_id,
            owner_id=current_user.id,
            project_id=ag.project_id,
            who=ag.who,
            topic=ag.topic,
            notes=ag.notes,
            linked_note_ids=[],
            linked_agenda_ids=[],
            date=ag.date,
        )
        if ag.created_at:
            item.created_at = ag.created_at.replace(tzinfo=timezone.utc)
        db.add(item)
        agenda_imported += 1

    await db.commit()

    async with db.begin():
        await sync_sequences(db)

    return CommitResult(
        projects_imported=projects_imported,
        projects_skipped=projects_skipped,
        actions_imported=actions_imported,
        waiting_for_imported=wf_imported,
        someday_imported=someday_imported,
        inbox_imported=inbox_imported,
        agenda_imported=agenda_imported,
        warnings=warnings,
    )
