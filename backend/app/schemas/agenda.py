from datetime import date as date_, datetime
from typing import Optional

from pydantic import BaseModel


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


class AgendaUpdate(BaseModel):
    project_id: Optional[str] = None
    who: Optional[list[str]] = None
    topic: Optional[str] = None
    notes: Optional[str] = None
    linked_note_ids: Optional[list[str]] = None
    linked_agenda_ids: Optional[list[str]] = None
    date: Optional[date_] = None
    status: Optional[str] = None


class AgendaResponse(AgendaBase):
    id: str
    status: str
    completed_at: Optional[datetime] = None
    created_at: datetime

    model_config = {"from_attributes": True}
