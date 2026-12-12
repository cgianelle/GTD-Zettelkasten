from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field

from app.enums import IssueStatus
from app.schemas.base import PatchSchema


class IssueCreate(BaseModel):
    project_id: str
    title: str
    description: Optional[str] = None
    status: IssueStatus = IssueStatus.backlog
    priority: int = Field(default=5, ge=1, le=10)
    linked_note_ids: list[str] = []


class IssueUpdate(PatchSchema):
    nullable_fields = frozenset({"description"})

    title: Optional[str] = None
    description: Optional[str] = None
    status: Optional[IssueStatus] = None
    priority: Optional[int] = Field(default=None, ge=1, le=10)
    linked_note_ids: Optional[list[str]] = None


class IssueResponse(BaseModel):
    id: str
    project_id: str
    title: str
    description: Optional[str] = None
    status: IssueStatus
    priority: int
    linked_note_ids: list[str]
    owner_id: int
    created_at: datetime
    resolved_at: Optional[datetime] = None

    model_config = {"from_attributes": True}
