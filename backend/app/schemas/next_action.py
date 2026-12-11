from datetime import date, datetime
from typing import Optional

from pydantic import BaseModel


class NextActionBase(BaseModel):
    project_ids: list[str] = []
    description: str
    notes: list[str] = []
    linked_note_ids: list[str] = []
    delegates: list[str] = []
    tags: list[str] = []
    deadline: Optional[date] = None
    status: str = "open"


class NextActionCreate(NextActionBase):
    pass


class NextActionUpdate(BaseModel):
    project_ids: Optional[list[str]] = None
    description: Optional[str] = None
    notes: Optional[list[str]] = None
    linked_note_ids: Optional[list[str]] = None
    delegates: Optional[list[str]] = None
    tags: Optional[list[str]] = None
    deadline: Optional[date] = None
    status: Optional[str] = None


class NextActionResponse(NextActionBase):
    id: str
    created_at: datetime
    completed_at: Optional[datetime] = None

    model_config = {"from_attributes": True}
