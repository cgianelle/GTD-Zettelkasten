"""Persists a parsed markdown import for one owner.

ID policy (see ARCHITECTURE.md, AD-1): IDs are one global namespace shared by all users.
Project IDs from the file are kept when free. When another user already holds an ID, the
project is re-keyed to a freshly allocated ID and references to it inside the same import
are rewritten. IDs a user already owns are skipped, so re-importing the same file is idempotent.
"""
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Iterable, Optional

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.enums import InboxStatus, SomedayStatus
from app.models.agenda import Agenda
from app.models.inbox import Inbox
from app.models.next_action import NextAction
from app.models.project import Project
from app.models.someday import Someday
from app.models.user import User
from app.models.waiting_for import WaitingFor
from app.services.id_generator import Prefix, reserve_ids, sync_sequences
from app.services.importer import ImportPreview, ParsedProject


@dataclass
class ImportOutcome:
    projects_imported: int = 0
    projects_skipped: int = 0
    actions_imported: int = 0
    waiting_for_imported: int = 0
    someday_imported: int = 0
    inbox_imported: int = 0
    agenda_imported: int = 0
    project_id_map: dict[str, str] = field(default_factory=dict)
    warnings: list[str] = field(default_factory=list)


def _as_utc(moment: Optional[datetime]) -> Optional[datetime]:
    return moment.replace(tzinfo=timezone.utc) if moment else None


def _stamp_created_at(entity, created_at: Optional[datetime]) -> None:
    if created_at:
        entity.created_at = _as_utc(created_at)


def _project_prefix(project: ParsedProject) -> str:
    return Prefix.WORKING_GROUP if project.item_type == "working_group" else Prefix.PROJECT


async def _existing_project_owners(db: AsyncSession, ids: Iterable[str]) -> dict[str, int]:
    rows = await db.execute(select(Project.id, Project.owner_id).where(Project.id.in_(list(ids))))
    return {project_id: owner_id for project_id, owner_id in rows.all()}


async def _allocate_free_project_id(db: AsyncSession, prefix: str, taken: set[str]) -> str:
    while True:
        (candidate,) = await reserve_ids(prefix, 1, db)
        if candidate not in taken:
            taken.add(candidate)
            return candidate


def _new_project(owner: User, project_id: str, parsed: ParsedProject) -> Project:
    return Project(
        id=project_id,
        owner_id=owner.id,
        item_type=parsed.item_type,
        objective=parsed.objective,
        links=parsed.links,
        target_date=parsed.target_date,
        status=parsed.status,
        priority=parsed.priority,
        raci_responsible=parsed.raci_responsible,
        raci_consulted=parsed.raci_consulted,
    )


async def _import_projects(db: AsyncSession, owner: User, preview: ImportPreview, outcome: ImportOutcome) -> None:
    file_ids = {p.id for p in preview.projects}
    owners = await _existing_project_owners(db, file_ids)
    taken = set(file_ids) | set(owners)
    seen: set[str] = set()

    for parsed in preview.projects:
        if owners.get(parsed.id) == owner.id or parsed.id in seen:
            outcome.warnings.append(f"Skipped duplicate project {parsed.id}")
            outcome.projects_skipped += 1
            continue
        seen.add(parsed.id)
        project_id = parsed.id
        if parsed.id in owners:  # held by another user
            project_id = await _allocate_free_project_id(db, _project_prefix(parsed), taken)
            outcome.project_id_map[parsed.id] = project_id
        db.add(_new_project(owner, project_id, parsed))
        outcome.projects_imported += 1

    if outcome.project_id_map:
        outcome.warnings.append(
            f"{len(outcome.project_id_map)} project(s) were assigned new IDs because their "
            "original IDs are already in use (see project_id_map)"
        )
    await db.flush()


def _remap(project_ids: list[str], id_map: dict[str, str]) -> list[str]:
    return [id_map.get(project_id, project_id) for project_id in project_ids]


async def _import_actions(db: AsyncSession, owner: User, preview: ImportPreview, outcome: ImportOutcome) -> None:
    ids = await reserve_ids(Prefix.ACTION, len(preview.actions), db)
    for entity_id, parsed in zip(ids, preview.actions, strict=True):
        action = NextAction(
            id=entity_id,
            owner_id=owner.id,
            project_ids=_remap(parsed.project_ids, outcome.project_id_map),
            description=parsed.description,
            notes=parsed.notes,
            delegates=parsed.delegates,
            deadline=parsed.deadline,
            status=parsed.status,
            completed_at=parsed.completed_at,
        )
        _stamp_created_at(action, parsed.created_at)
        db.add(action)
    outcome.actions_imported = len(ids)


async def _import_waiting_for(db: AsyncSession, owner: User, preview: ImportPreview, outcome: ImportOutcome) -> None:
    ids = await reserve_ids(Prefix.WAITING_FOR, len(preview.waiting_for), db)
    for entity_id, parsed in zip(ids, preview.waiting_for, strict=True):
        item = WaitingFor(
            id=entity_id,
            owner_id=owner.id,
            project_ids=_remap(parsed.project_ids, outcome.project_id_map),
            who=parsed.who,
            description=parsed.description,
            notes=parsed.notes,
            status=parsed.status,
        )
        _stamp_created_at(item, parsed.created_at)
        db.add(item)
    outcome.waiting_for_imported = len(ids)


async def _import_someday(db: AsyncSession, owner: User, preview: ImportPreview, outcome: ImportOutcome) -> None:
    ids = await reserve_ids(Prefix.SOMEDAY, len(preview.someday), db)
    for entity_id, parsed in zip(ids, preview.someday, strict=True):
        item = Someday(
            id=entity_id,
            owner_id=owner.id,
            objective=parsed.objective,
            links=parsed.links,
            status=SomedayStatus.active,
        )
        _stamp_created_at(item, parsed.created_at)
        db.add(item)
    outcome.someday_imported = len(ids)


async def _import_inbox(db: AsyncSession, owner: User, preview: ImportPreview, outcome: ImportOutcome) -> None:
    ids = await reserve_ids(Prefix.INBOX, len(preview.inbox), db)
    for entity_id, parsed in zip(ids, preview.inbox, strict=True):
        item = Inbox(
            id=entity_id,
            owner_id=owner.id,
            content=parsed.content,
            notes=[],
            status=InboxStatus.open,
        )
        _stamp_created_at(item, parsed.created_at)
        db.add(item)
    outcome.inbox_imported = len(ids)


async def _import_agenda(db: AsyncSession, owner: User, preview: ImportPreview, outcome: ImportOutcome) -> None:
    ids = await reserve_ids(Prefix.AGENDA, len(preview.agenda), db)
    for entity_id, parsed in zip(ids, preview.agenda, strict=True):
        item = Agenda(
            id=entity_id,
            owner_id=owner.id,
            project_id=outcome.project_id_map.get(parsed.project_id, parsed.project_id) if parsed.project_id else None,
            who=parsed.who,
            topic=parsed.topic,
            notes=parsed.notes,
            linked_note_ids=[],
            linked_agenda_ids=[],
            date=parsed.date,
        )
        _stamp_created_at(item, parsed.created_at)
        db.add(item)
    outcome.agenda_imported = len(ids)


async def commit_import(db: AsyncSession, owner: User, preview: ImportPreview) -> ImportOutcome:
    """Write everything in one transaction, including the sequence resync."""
    outcome = ImportOutcome(warnings=list(preview.all_warnings))
    await _import_projects(db, owner, preview, outcome)
    await _import_actions(db, owner, preview, outcome)
    await _import_waiting_for(db, owner, preview, outcome)
    await _import_someday(db, owner, preview, outcome)
    await _import_inbox(db, owner, preview, outcome)
    await _import_agenda(db, owner, preview, outcome)
    await db.flush()
    await sync_sequences(db)
    await db.commit()
    return outcome
