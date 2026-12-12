from datetime import date as Date, datetime
from typing import Optional

from pydantic import BaseModel

from app.schemas.base import PatchSchema


class NoteBase(BaseModel):
    reference_ids: list[str] = []
    linked_note_ids: list[str] = []
    date: Date
    details: str
    tags: list[str] = []


class NoteCreate(BaseModel):
    reference_ids: list[str] = []
    linked_note_ids: list[str] = []
    date: Optional[Date] = None  # auto-filled to today if not provided
    details: str
    tags: list[str] = []


class NoteUpdate(PatchSchema):
    reference_ids: Optional[list[str]] = None
    linked_note_ids: Optional[list[str]] = None
    date: Optional[Date] = None
    details: Optional[str] = None
    tags: Optional[list[str]] = None


class NoteResponse(NoteBase):
    id: str
    created_at: datetime

    model_config = {"from_attributes": True}
