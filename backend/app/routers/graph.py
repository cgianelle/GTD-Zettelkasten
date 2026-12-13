from fastapi import APIRouter, Depends

from app.dependencies import CurrentUser, DbSession, get_current_active_user
from app.schemas.graph import GraphResponse
from app.services.graph_builder import build_graph, load_sources

router = APIRouter(prefix="/graph", tags=["graph"], dependencies=[Depends(get_current_active_user)])


@router.get("", response_model=GraphResponse)
async def get_graph(db: DbSession, current_user: CurrentUser, include_archived: bool = False):
    return build_graph(await load_sources(db, current_user, include_archived))
