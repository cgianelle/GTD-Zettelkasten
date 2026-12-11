from datetime import date, datetime
from typing import Optional

from pydantic import BaseModel, Field


class ProjectBase(BaseModel):
    item_type: str = "project"  # project | working_group
    name: Optional[str] = None
    objective: str
    links: list[str] = []
    related_ids: list[str] = []
    target_date: Optional[date] = None
    status: str = "planning"
    priority: int = Field(default=5, ge=1, le=10)
    raci_responsible: list[str] = []
    raci_consulted: list[str] = []


class ProjectCreate(ProjectBase):
    pass


class ProjectUpdate(BaseModel):
    item_type: Optional[str] = None
    name: Optional[str] = None
    objective: Optional[str] = None
    links: Optional[list[str]] = None
    related_ids: Optional[list[str]] = None
    target_date: Optional[date] = None
    status: Optional[str] = None
    priority: Optional[int] = Field(default=None, ge=1, le=10)
    raci_responsible: Optional[list[str]] = None
    raci_consulted: Optional[list[str]] = None


class ProjectResponse(ProjectBase):
    id: str
    created_at: datetime
    archived_at: Optional[datetime] = None

    model_config = {"from_attributes": True}
