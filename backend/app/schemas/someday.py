from datetime import datetime
from typing import Optional

from pydantic import BaseModel

from app.enums import SomedayStatus
from app.schemas.base import PatchSchema


class SomedayBase(BaseModel):
    objective: str
    links: list[str] = []
    project_ids: list[str] = []
    status: SomedayStatus = SomedayStatus.active


class SomedayCreate(SomedayBase):
    pass


class SomedayUpdate(PatchSchema):
    objective: Optional[str] = None
    links: Optional[list[str]] = None
    project_ids: Optional[list[str]] = None
    status: Optional[SomedayStatus] = None


class SomedayResponse(SomedayBase):
    id: str
    created_at: datetime

    model_config = {"from_attributes": True}
