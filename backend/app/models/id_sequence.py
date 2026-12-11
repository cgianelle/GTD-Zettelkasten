from sqlalchemy import Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class IdSequence(Base):
    __tablename__ = "id_sequences"

    prefix: Mapped[str] = mapped_column(String(4), primary_key=True)
    last_val: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
