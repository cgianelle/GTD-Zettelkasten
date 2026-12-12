"""Builds the zettelkasten graph: one declarative table of entity kinds, one generic loop."""
from dataclasses import dataclass, field
from typing import Any, Callable, Optional

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.enums import ActionStatus, InboxStatus, SomedayStatus, WaitingForStatus
from app.models.agenda import Agenda
from app.models.inbox import Inbox
from app.models.next_action import NextAction
from app.models.note import Note
from app.models.project import Project
from app.models.someday import Someday
from app.models.user import User
from app.models.waiting_for import WaitingFor
from app.schemas.graph import GraphEdge, GraphNode, GraphResponse

LABEL_MAX = 60


@dataclass(frozen=True)
class GraphSource:
    model: type
    entity_type: Callable[[Any], str]
    label: Callable[[Any], str]
    status: Callable[[Any], str]
    # (attribute holding the target id(s), edge type); the attribute may be a scalar or a list.
    edges: tuple[tuple[str, str], ...] = ()
    # Extra filter applied unless archived/closed items are requested.
    active_filter: Optional[Callable[[], Any]] = None


def _constant(value: str) -> Callable[[Any], str]:
    return lambda _entity: value


SOURCES: tuple[GraphSource, ...] = (
    GraphSource(
        Project,
        entity_type=lambda p: p.item_type,
        label=lambda p: (p.name or p.objective)[:LABEL_MAX],
        status=lambda p: p.status,
        edges=(("related_ids", "related"),),
        active_filter=lambda: Project.archived_at.is_(None),
    ),
    GraphSource(
        NextAction,
        entity_type=_constant("action"),
        label=lambda a: a.description[:LABEL_MAX],
        status=lambda a: a.status,
        edges=(("project_ids", "belongs_to"), ("linked_note_ids", "references")),
        active_filter=lambda: NextAction.status == ActionStatus.open,
    ),
    GraphSource(
        WaitingFor,
        entity_type=_constant("waiting_for"),
        label=lambda w: w.description[:LABEL_MAX],
        status=lambda w: w.status,
        edges=(("project_ids", "belongs_to"), ("linked_note_ids", "references")),
        active_filter=lambda: WaitingFor.status == WaitingForStatus.open,
    ),
    GraphSource(
        Note,
        entity_type=_constant("note"),
        label=lambda n: n.details[:LABEL_MAX],
        status=_constant("active"),
        edges=(("reference_ids", "references"), ("linked_note_ids", "linked_note")),
    ),
    GraphSource(
        Someday,
        entity_type=_constant("someday"),
        label=lambda s: s.objective[:LABEL_MAX],
        status=lambda s: s.status,
        edges=(("project_ids", "belongs_to"),),
        active_filter=lambda: Someday.status == SomedayStatus.active,
    ),
    GraphSource(
        Inbox,
        entity_type=_constant("inbox"),
        label=lambda i: i.content[:LABEL_MAX],
        status=lambda i: i.status,
        active_filter=lambda: Inbox.status == InboxStatus.open,
    ),
    GraphSource(
        Agenda,
        entity_type=_constant("agenda"),
        label=lambda ag: ag.topic[:LABEL_MAX],
        status=_constant("active"),
        edges=(("project_id", "belongs_to"), ("linked_note_ids", "references"), ("linked_agenda_ids", "linked_agenda")),
    ),
)


@dataclass
class LoadedSource:
    source: GraphSource
    rows: list[Any] = field(default_factory=list)


async def load_sources(db: AsyncSession, user: User, include_archived: bool) -> list[LoadedSource]:
    loaded = []
    for source in SOURCES:
        query = select(source.model).where(source.model.owner_id == user.id)
        if source.active_filter and not include_archived:
            query = query.where(source.active_filter())
        loaded.append(LoadedSource(source, list((await db.execute(query)).scalars().all())))
    return loaded


def _targets(entity: Any, attribute: str) -> list[str]:
    value = getattr(entity, attribute)
    if value is None:
        return []
    return [value] if isinstance(value, str) else list(value)


def build_graph(loaded: list[LoadedSource]) -> GraphResponse:
    """Pure: turns loaded rows into nodes and edges, dropping edges whose ends are not in the graph."""
    nodes: list[GraphNode] = []
    edges: list[GraphEdge] = []
    for group in loaded:
        for entity in group.rows:
            nodes.append(GraphNode(
                id=entity.id,
                label=group.source.label(entity),
                entity_type=group.source.entity_type(entity),
                status=group.source.status(entity),
            ))
            for attribute, edge_type in group.source.edges:
                edges.extend(
                    GraphEdge(source=entity.id, target=target, edge_type=edge_type)
                    for target in _targets(entity, attribute)
                )
    node_ids = {node.id for node in nodes}
    connected = [e for e in edges if e.source in node_ids and e.target in node_ids]
    return GraphResponse(nodes=nodes, edges=connected)
