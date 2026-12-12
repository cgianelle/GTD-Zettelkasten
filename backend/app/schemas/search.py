from pydantic import BaseModel


class SearchResult(BaseModel):
    id: str
    entity_type: str
    title: str
    status: str
