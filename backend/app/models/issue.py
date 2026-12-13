from datetime import datetime
from typing import Optional

from sqlalchemy import DateTime, ForeignKey, func, Index, Integer, SmallInteger, String, Text
from sqlalchemy.dialects.postgresql import ARRAY
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class Issue(Base):
    __tablename__ = "issues"
    __table_args__ = (
        Index("idx_issues_owner_id", "owner_id"),
        Index("idx_issues_project_id", "project_id"),
        Index("idx_issues_status", "status"),
    )

    id: Mapped[str] = mapped_column(String(16), primary_key=True)
    project_id: Mapped[str] = mapped_column(Text, nullable=False)
    title: Mapped[str] = mapped_column(Text, nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="backlog")
    priority: Mapped[int] = mapped_column(SmallInteger, nullable=False, default=5)
    linked_note_ids: Mapped[list[str]] = mapped_column(ARRAY(Text), nullable=False, default=list)
    owner_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    resolved_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
