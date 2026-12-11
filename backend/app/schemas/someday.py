from datetime import datetime
from typing import Optional

from pydantic import BaseModel


class SomedayBase(BaseModel):
    objective: str
    links: list[str] = []
    project_ids: list[str] = []
    status: str = "active"


class SomedayCreate(SomedayBase):
    pass


class SomedayUpdate(BaseModel):
    objective: Optional[str] = None
    links: Optional[list[str]] = None
    project_ids: Optional[list[str]] = None
    status: Optional[str] = None


class SomedayResponse(SomedayBase):
    id: str
    created_at: datetime

    model_config = {"from_attributes": True}
