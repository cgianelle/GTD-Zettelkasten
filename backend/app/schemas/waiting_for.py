from datetime import date, datetime
from typing import Optional

from pydantic import BaseModel

from app.enums import WaitingForStatus
from app.schemas.base import PatchSchema


class WaitingForBase(BaseModel):
    project_ids: list[str] = []
    who: list[str] = []
    description: str
    notes: list[str] = []
    linked_note_ids: list[str] = []
    tags: list[str] = []
    status: WaitingForStatus = WaitingForStatus.open
    follow_up_date: Optional[date] = None


class WaitingForCreate(WaitingForBase):
    pass


class WaitingForUpdate(PatchSchema):
    nullable_fields = frozenset({"follow_up_date"})

    project_ids: Optional[list[str]] = None
    who: Optional[list[str]] = None
    description: Optional[str] = None
    notes: Optional[list[str]] = None
    linked_note_ids: Optional[list[str]] = None
    tags: Optional[list[str]] = None
    status: Optional[WaitingForStatus] = None
    follow_up_date: Optional[date] = None


class WaitingForResponse(WaitingForBase):
    id: str
    created_at: datetime
    resolved_at: Optional[datetime] = None

    model_config = {"from_attributes": True}
