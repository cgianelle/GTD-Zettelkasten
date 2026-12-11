from datetime import date, datetime
from typing import Optional

from sqlalchemy import ARRAY, Date, DateTime, ForeignKey, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class Agenda(Base):
    __tablename__ = "agenda"

    id: Mapped[str] = mapped_column(String(16), primary_key=True)
    project_id: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    who: Mapped[list[str]] = mapped_column(ARRAY(Text), nullable=False, default=list)
    topic: Mapped[str] = mapped_column(Text, nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    linked_note_ids: Mapped[list[str]] = mapped_column(ARRAY(Text), nullable=False, default=list)
    linked_agenda_ids: Mapped[list[str]] = mapped_column(ARRAY(Text), nullable=False, default=list)
    date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="open", server_default="open")
    completed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    owner_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
