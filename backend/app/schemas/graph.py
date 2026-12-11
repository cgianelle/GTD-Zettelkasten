from pydantic import BaseModel


class GraphNode(BaseModel):
    id: str
    label: str
    entity_type: str  # project|working_group|action|waiting_for|note|someday|inbox
    status: str


class GraphEdge(BaseModel):
    source: str
    target: str
    edge_type: str  # belongs_to|references|linked_note


class GraphResponse(BaseModel):
    nodes: list[GraphNode]
    edges: list[GraphEdge]
