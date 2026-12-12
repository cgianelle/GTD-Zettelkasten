from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, func, Index, Integer, String, Text
from sqlalchemy.dialects.postgresql import ARRAY
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class Someday(Base):
    __tablename__ = "someday"
    __table_args__ = (
        Index("idx_someday_owner_id", "owner_id"),
        Index("idx_someday_status", "status"),
    )

    id: Mapped[str] = mapped_column(String(16), primary_key=True)
    objective: Mapped[str] = mapped_column(Text, nullable=False)
    links: Mapped[list[str]] = mapped_column(ARRAY(Text), nullable=False, default=list)
    project_ids: Mapped[list[str]] = mapped_column(ARRAY(Text), nullable=False, default=list)
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="active")  # active|promoted|removed
    owner_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
