from datetime import date, datetime
from typing import Optional

from pydantic import BaseModel, Field

from app.enums import ItemType, ProjectStatus
from app.schemas.base import PatchSchema


class ProjectBase(BaseModel):
    item_type: ItemType = ItemType.project
    name: Optional[str] = None
    objective: str
    links: list[str] = []
    related_ids: list[str] = []
    target_date: Optional[date] = None
    status: ProjectStatus = ProjectStatus.planning
    priority: int = Field(default=5, ge=1, le=10)
    raci_responsible: list[str] = []
    raci_consulted: list[str] = []


class ProjectCreate(ProjectBase):
    pass


class ProjectUpdate(PatchSchema):
    # item_type is deliberately absent: it decides the ID prefix and is immutable after creation.
    nullable_fields = frozenset({"name", "target_date"})

    name: Optional[str] = None
    objective: Optional[str] = None
    links: Optional[list[str]] = None
    related_ids: Optional[list[str]] = None
    target_date: Optional[date] = None
    status: Optional[ProjectStatus] = None
    priority: Optional[int] = Field(default=None, ge=1, le=10)
    raci_responsible: Optional[list[str]] = None
    raci_consulted: Optional[list[str]] = None


class ProjectResponse(ProjectBase):
    id: str
    created_at: datetime
    archived_at: Optional[datetime] = None

    model_config = {"from_attributes": True}
