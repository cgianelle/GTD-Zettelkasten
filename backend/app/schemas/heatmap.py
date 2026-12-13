from pydantic import BaseModel


class HeatmapEntry(BaseModel):
    project_id: str
    project_name: str
    item_type: str
    status: str
    total: int
    buckets: list[int]


class HeatmapResponse(BaseModel):
    period: str
    bucket_labels: list[str]
    entries: list[HeatmapEntry]
