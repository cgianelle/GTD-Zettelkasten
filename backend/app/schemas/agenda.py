from datetime import date as date_, datetime
from typing import Optional

from pydantic import BaseModel

from app.enums import AgendaStatus
from app.schemas.base import PatchSchema


class AgendaBase(BaseModel):
    project_id: Optional[str] = None
    who: list[str]
    topic: str
    notes: Optional[str] = None
    linked_note_ids: list[str] = []
    linked_agenda_ids: list[str] = []
    date: Optional[date_] = None


class AgendaCreate(AgendaBase):
    pass


class AgendaUpdate(PatchSchema):
    nullable_fields = frozenset({"project_id", "notes", "date"})

    project_id: Optional[str] = None
    who: Optional[list[str]] = None
    topic: Optional[str] = None
    notes: Optional[str] = None
    linked_note_ids: Optional[list[str]] = None
    linked_agenda_ids: Optional[list[str]] = None
    date: Optional[date_] = None
    status: Optional[AgendaStatus] = None


class AgendaResponse(AgendaBase):
    id: str
    status: AgendaStatus
    completed_at: Optional[datetime] = None
    created_at: datetime

    model_config = {"from_attributes": True}
