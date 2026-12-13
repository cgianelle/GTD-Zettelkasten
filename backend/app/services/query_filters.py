"""Reusable query-building helpers for the list endpoints."""
from typing import Any, Optional

from sqlalchemy import Select, select

from app.models.user import User


def owned_by(model: Any, user: User) -> Select:
    return select(model).where(model.owner_id == user.id)


def with_array_member(query: Select, column: Any, value: Optional[str]) -> Select:
    """Filter rows whose array column contains ``value`` (uses ``@>``, so a GIN index applies)."""
    if not value:
        return query
    return query.where(column.contains([value]))


def with_status(query: Select, model: Any, status: Optional[str], default_status: Optional[str]) -> Select:
    """Explicit status wins; otherwise fall back to ``default_status`` (``None`` means no filter)."""
    effective = status or default_status
    return query.where(model.status == effective) if effective else query


def escape_like(text: str) -> str:
    """Escape LIKE wildcards so user input matches literally (pair with ``escape='\\\\'``)."""
    return text.replace("\\", "\\\\").replace("%", r"\%").replace("_", r"\_")
