from datetime import date, datetime
from typing import Optional

from sqlalchemy import Date, DateTime, ForeignKey, func, Index, Integer, SmallInteger, String, Text
from sqlalchemy.dialects.postgresql import ARRAY
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class Project(Base):
    __tablename__ = "projects"
    __table_args__ = (
        Index("idx_projects_archived_at", "archived_at"),
        Index("idx_projects_owner_id", "owner_id"),
        Index("idx_projects_status", "status"),
    )

    id: Mapped[str] = mapped_column(String(16), primary_key=True)
    item_type: Mapped[str] = mapped_column(String(16), nullable=False)  # project | working_group
    name: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    objective: Mapped[str] = mapped_column(Text, nullable=False)
    links: Mapped[list[str]] = mapped_column(ARRAY(Text), nullable=False, default=list)
    related_ids: Mapped[list[str]] = mapped_column(ARRAY(Text), nullable=False, default=list)
    target_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="planning")
    priority: Mapped[int] = mapped_column(SmallInteger, nullable=False, default=5)
    raci_responsible: Mapped[list[str]] = mapped_column(ARRAY(Text), nullable=False, default=list)
    raci_consulted: Mapped[list[str]] = mapped_column(ARRAY(Text), nullable=False, default=list)
    owner_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    archived_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
