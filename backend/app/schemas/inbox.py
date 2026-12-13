from datetime import datetime
from typing import Optional

from pydantic import BaseModel

from app.enums import InboxStatus
from app.schemas.base import PatchSchema


class InboxBase(BaseModel):
    content: str
    notes: list[str] = []
    status: InboxStatus = InboxStatus.open


class InboxCreate(InboxBase):
    pass


class InboxUpdate(PatchSchema):
    content: Optional[str] = None
    notes: Optional[list[str]] = None
    status: Optional[InboxStatus] = None


class InboxProcessRequest(BaseModel):
    target_type: Optional[str] = None  # project|action|waiting_for|note|someday|issue
    target_id: Optional[str] = None


class InboxResponse(InboxBase):
    id: str
    created_at: datetime
    processed_at: Optional[datetime] = None

    model_config = {"from_attributes": True}
