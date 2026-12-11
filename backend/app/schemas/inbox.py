from datetime import datetime
from typing import Optional

from pydantic import BaseModel


class InboxBase(BaseModel):
    content: str
    notes: list[str] = []
    status: str = "open"


class InboxCreate(InboxBase):
    pass


class InboxUpdate(BaseModel):
    content: Optional[str] = None
    notes: Optional[list[str]] = None
    status: Optional[str] = None


class InboxProcessRequest(BaseModel):
    target_type: Optional[str] = None  # project|action|waiting_for|note|someday|issue
    target_id: Optional[str] = None


class InboxResponse(InboxBase):
    id: str
    created_at: datetime
    processed_at: Optional[datetime] = None

    model_config = {"from_attributes": True}
