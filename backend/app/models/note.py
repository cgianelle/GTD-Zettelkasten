from datetime import date, datetime

from sqlalchemy import Date, DateTime, ForeignKey, func, Index, Integer, String, Text
from sqlalchemy.dialects.postgresql import ARRAY
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class Note(Base):
    __tablename__ = "notes"
    __table_args__ = (
        Index("idx_notes_owner_id", "owner_id"),
        Index("idx_notes_refs", "reference_ids", postgresql_using="gin"),
        Index("idx_notes_tags", "tags", postgresql_using="gin"),
    )

    id: Mapped[str] = mapped_column(String(16), primary_key=True)
    reference_ids: Mapped[list[str]] = mapped_column(ARRAY(Text), nullable=False, default=list)
    linked_note_ids: Mapped[list[str]] = mapped_column(ARRAY(Text), nullable=False, default=list)
    date: Mapped[date] = mapped_column(Date, nullable=False)
    details: Mapped[str] = mapped_column(Text, nullable=False)
    tags: Mapped[list[str]] = mapped_column(ARRAY(Text), nullable=False, default=list)
    owner_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
