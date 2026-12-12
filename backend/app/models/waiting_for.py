from datetime import date, datetime
from typing import Optional

from sqlalchemy import Date, DateTime, ForeignKey, func, Index, Integer, String, Text
from sqlalchemy.dialects.postgresql import ARRAY
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class WaitingFor(Base):
    __tablename__ = "waiting_for"
    __table_args__ = (
        Index("idx_waiting_for_owner_id", "owner_id"),
        Index("idx_wf_status", "status"),
        Index("ix_waiting_for_tags", "tags", postgresql_using="gin"),
    )

    id: Mapped[str] = mapped_column(String(16), primary_key=True)
    project_ids: Mapped[list[str]] = mapped_column(ARRAY(Text), nullable=False, default=list)
    who: Mapped[list[str]] = mapped_column(ARRAY(Text), nullable=False, default=list)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    notes: Mapped[list[str]] = mapped_column(ARRAY(Text), nullable=False, default=list)
    linked_note_ids: Mapped[list[str]] = mapped_column(ARRAY(Text), nullable=False, default=list)
    tags: Mapped[list[str]] = mapped_column(ARRAY(Text), nullable=False, default=list)
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="open")  # open|received|removed
    owner_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    resolved_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    follow_up_date: Mapped[Optional[date]] = mapped_column(Date(), nullable=True)
