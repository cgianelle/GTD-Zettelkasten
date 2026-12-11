from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.dependencies import get_current_active_user, get_db
from app.models.agenda import Agenda
from app.models.inbox import Inbox
from app.models.next_action import NextAction
from app.models.note import Note
from app.models.project import Project
from app.models.someday import Someday
from app.models.user import User
from app.models.waiting_for import WaitingFor
from app.schemas.graph import GraphEdge, GraphNode, GraphResponse

router = APIRouter(prefix="/graph", tags=["graph"], dependencies=[Depends(get_current_active_user)])


@router.get("", response_model=GraphResponse)
async def get_graph(
    include_archived: bool = False,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    nodes: list[GraphNode] = []
    edges: list[GraphEdge] = []

    def base_q(model):
        return select(model).where(model.owner_id == current_user.id)

    # Projects
    project_related: list[tuple[str, str]] = []
    q = base_q(Project)
    if not include_archived:
        q = q.where(Project.archived_at.is_(None))
    for p in (await db.execute(q)).scalars().all():
        nodes.append(GraphNode(
            id=p.id,
            label=(p.name or p.objective)[:60],
            entity_type=p.item_type,
            status=p.status,
        ))
        for rid in p.related_ids:
            project_related.append((p.id, rid))

    # Next actions
    q = base_q(NextAction)
    if not include_archived:
        q = q.where(NextAction.status == "open")
    for a in (await db.execute(q)).scalars().all():
        nodes.append(GraphNode(
            id=a.id,
            label=a.description[:60],
            entity_type="action",
            status=a.status,
        ))
        for pid in a.project_ids:
            edges.append(GraphEdge(source=a.id, target=pid, edge_type="belongs_to"))
        for nid in a.linked_note_ids:
            edges.append(GraphEdge(source=a.id, target=nid, edge_type="references"))

    # Waiting for
    q = base_q(WaitingFor)
    if not include_archived:
        q = q.where(WaitingFor.status == "open")
    for w in (await db.execute(q)).scalars().all():
        nodes.append(GraphNode(
            id=w.id,
            label=w.description[:60],
            entity_type="waiting_for",
            status=w.status,
        ))
        for pid in w.project_ids:
            edges.append(GraphEdge(source=w.id, target=pid, edge_type="belongs_to"))
        for nid in w.linked_note_ids:
            edges.append(GraphEdge(source=w.id, target=nid, edge_type="references"))

    # Notes
    for n in (await db.execute(base_q(Note))).scalars().all():
        nodes.append(GraphNode(
            id=n.id,
            label=n.details[:60],
            entity_type="note",
            status="active",
        ))
        for ref_id in n.reference_ids:
            edges.append(GraphEdge(source=n.id, target=ref_id, edge_type="references"))
        for linked_id in n.linked_note_ids:
            edges.append(GraphEdge(source=n.id, target=linked_id, edge_type="linked_note"))

    # Someday
    q = base_q(Someday)
    if not include_archived:
        q = q.where(Someday.status == "active")
    for s in (await db.execute(q)).scalars().all():
        nodes.append(GraphNode(
            id=s.id,
            label=s.objective[:60],
            entity_type="someday",
            status=s.status,
        ))
        for pid in s.project_ids:
            edges.append(GraphEdge(source=s.id, target=pid, edge_type="belongs_to"))

    # Inbox
    q = base_q(Inbox)
    if not include_archived:
        q = q.where(Inbox.status == "open")
    for i in (await db.execute(q)).scalars().all():
        nodes.append(GraphNode(
            id=i.id,
            label=i.content[:60],
            entity_type="inbox",
            status=i.status,
        ))

    # Agenda
    for ag in (await db.execute(select(Agenda).where(Agenda.owner_id == current_user.id))).scalars().all():
        nodes.append(GraphNode(
            id=ag.id,
            label=ag.topic[:60],
            entity_type="agenda",
            status="active",
        ))
        if ag.project_id:
            edges.append(GraphEdge(source=ag.id, target=ag.project_id, edge_type="belongs_to"))
        for nid in ag.linked_note_ids:
            edges.append(GraphEdge(source=ag.id, target=nid, edge_type="references"))
        for aid in ag.linked_agenda_ids:
            edges.append(GraphEdge(source=ag.id, target=aid, edge_type="linked_agenda"))

    # Project / WG → Project / WG relationships
    for source_id, target_id in project_related:
        edges.append(GraphEdge(source=source_id, target=target_id, edge_type="related"))

    # Deduplicate edges (remove references to nodes not in the graph)
    node_ids = {n.id for n in nodes}
    edges = [e for e in edges if e.source in node_ids and e.target in node_ids]

    return GraphResponse(nodes=nodes, edges=edges)
