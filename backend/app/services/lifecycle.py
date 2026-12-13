"""Status transitions and the timestamps that must accompany them (one place, not per router)."""
from datetime import datetime, timezone
from typing import Any

from app.enums import (
    ActionStatus,
    AgendaStatus,
    InboxStatus,
    IssueStatus,
    WaitingForStatus,
)
from app.models.agenda import Agenda
from app.models.inbox import Inbox
from app.models.issue import Issue
from app.models.next_action import NextAction
from app.models.waiting_for import WaitingFor

REMOVED = "removed"

# model -> (statuses that close the item, timestamp column stamped when closing)
_CLOSING: dict[type, tuple[frozenset[str], str]] = {
    NextAction: (frozenset({ActionStatus.completed}), "completed_at"),
    WaitingFor: (frozenset({WaitingForStatus.received}), "resolved_at"),
    Inbox: (frozenset({InboxStatus.processed}), "processed_at"),
    Agenda: (frozenset({AgendaStatus.completed}), "completed_at"),
    Issue: (frozenset({IssueStatus.done}), "resolved_at"),
}


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def set_status(entity: Any, new_status: str) -> None:
    """Set ``status`` and keep the matching closing timestamp consistent.

    Closing stamps the timestamp (once); reopening clears it; ``removed`` leaves it as history.
    """
    changed = entity.status != new_status
    entity.status = new_status
    rule = _CLOSING.get(type(entity))
    if rule is None:
        return
    closing_statuses, timestamp_attr = rule
    if new_status in closing_statuses:
        if changed or getattr(entity, timestamp_attr) is None:
            setattr(entity, timestamp_attr, utcnow())
    elif new_status != REMOVED:
        setattr(entity, timestamp_attr, None)
