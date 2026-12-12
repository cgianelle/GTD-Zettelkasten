from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends

from app.dependencies import CurrentUser, DbSession, get_current_active_user
from app.models.note import Note
from app.schemas.note import NoteCreate, NoteResponse, NoteUpdate
from app.services.crud import apply_patch, get_owned_or_404, save
from app.services.id_generator import Prefix, next_id
from app.services.query_filters import owned_by, with_array_member

router = APIRouter(prefix="/notes", tags=["notes"], dependencies=[Depends(get_current_active_user)])

LABEL = "Note"


@router.get("", response_model=list[NoteResponse])
async def list_notes(
    db: DbSession,
    current_user: CurrentUser,
    reference_id: Optional[str] = None,
    tag: Optional[str] = None,
):
    q = owned_by(Note, current_user)
    q = with_array_member(q, Note.reference_ids, reference_id)
    q = with_array_member(q, Note.tags, tag)
    q = q.order_by(Note.date.desc(), Note.created_at.desc())
    return (await db.execute(q)).scalars().all()


@router.post("", response_model=NoteResponse, status_code=201)
async def create_note(data: NoteCreate, db: DbSession, current_user: CurrentUser):
    note_data = data.model_dump()
    if note_data["date"] is None:
        note_data["date"] = date.today()
    note = Note(id=await next_id(Prefix.NOTE, db), owner_id=current_user.id, **note_data)
    db.add(note)
    return await save(db, note)


@router.get("/{note_id}", response_model=NoteResponse)
async def get_note(note_id: str, db: DbSession, current_user: CurrentUser):
    return await get_owned_or_404(db, Note, note_id, current_user, LABEL)


@router.patch("/{note_id}", response_model=NoteResponse)
async def update_note(note_id: str, data: NoteUpdate, db: DbSession, current_user: CurrentUser):
    note = await get_owned_or_404(db, Note, note_id, current_user, LABEL)
    apply_patch(note, data)
    return await save(db, note)


@router.delete("/{note_id}", status_code=204)
async def delete_note(note_id: str, db: DbSession, current_user: CurrentUser):
    note = await get_owned_or_404(db, Note, note_id, current_user, LABEL)
    await db.delete(note)
    await db.commit()
