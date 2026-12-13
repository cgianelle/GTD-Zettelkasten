"""Closed vocabularies shared by schemas, models and routers (Replace Type Code with Enum)."""
from enum import StrEnum


class ItemType(StrEnum):
    project = "project"
    working_group = "working_group"


class ProjectStatus(StrEnum):
    planning = "planning"
    in_progress = "in-progress"
    blocked = "blocked"
    paused = "paused"
    completed = "completed"
    abandoned = "abandoned"


class ActionStatus(StrEnum):
    open = "open"
    completed = "completed"
    removed = "removed"


class WaitingForStatus(StrEnum):
    open = "open"
    received = "received"
    removed = "removed"


class SomedayStatus(StrEnum):
    active = "active"
    promoted = "promoted"
    removed = "removed"


class InboxStatus(StrEnum):
    open = "open"
    processed = "processed"
    removed = "removed"


class AgendaStatus(StrEnum):
    open = "open"
    completed = "completed"


class IssueStatus(StrEnum):
    backlog = "backlog"
    todo = "todo"
    in_progress = "in-progress"
    in_review = "in-review"
    done = "done"
