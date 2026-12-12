"""Table of the owner-scoped entity routers, shared by the isolation and lifecycle tests."""
from dataclasses import dataclass, field


@dataclass(frozen=True)
class EntitySpec:
    name: str
    path: str
    create: dict
    patch: dict
    transitions: tuple[str, ...] = ()
    hard_delete: bool = False
    deletable: bool = True
    list_params: dict = field(default_factory=dict)


ENTITIES = [
    EntitySpec("project", "/projects", {"objective": "Ship the thing"}, {"objective": "Ship it faster"}),
    EntitySpec("action", "/actions", {"description": "Write report"}, {"description": "Write the report"},
               transitions=("complete",)),
    EntitySpec("waiting_for", "/waiting-for", {"description": "Reply from vendor", "who": ["acme"]},
               {"description": "Vendor reply"}, transitions=("resolve",)),
    EntitySpec("note", "/notes", {"details": "Interesting idea"}, {"details": "Better idea"}, hard_delete=True),
    EntitySpec("someday", "/someday", {"objective": "Learn Rust"}, {"objective": "Learn Go"},
               transitions=("promote",)),
    EntitySpec("inbox", "/inbox", {"content": "Call dentist"}, {"content": "Call the dentist"},
               transitions=("process",)),
    EntitySpec("agenda", "/agenda", {"who": ["sam"], "topic": "Budget"}, {"topic": "Budget review"},
               transitions=("complete", "reopen"), deletable=False),
    EntitySpec("issue", "/issues", {"project_id": "p001", "title": "Broken login"}, {"title": "Login broken"},
               hard_delete=True),
]

ENTITY_IDS = [spec.name for spec in ENTITIES]
