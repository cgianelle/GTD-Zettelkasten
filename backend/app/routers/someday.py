from fastapi import APIRouter, Depends

from app.dependencies import CurrentUser, DbSession, get_current_active_user
from app.enums import SomedayStatus
from app.models.someday import Someday
from app.schemas.someday import SomedayCreate, SomedayResponse, SomedayUpdate
from app.services.crud import apply_patch, get_owned_or_404, save
from app.services.id_generator import Prefix, next_id
from app.services.lifecycle import set_status
from app.services.query_filters import owned_by, with_status

router = APIRouter(prefix="/someday", tags=["someday"], dependencies=[Depends(get_current_active_user)])

LABEL = "Someday item"


@router.get("", response_model=list[SomedayResponse])
async def list_someday(db: DbSession, current_user: CurrentUser, include_inactive: bool = False):
    q = owned_by(Someday, current_user)
    q = with_status(q, Someday, None, None if include_inactive else SomedayStatus.active)
    q = q.order_by(Someday.created_at.desc())
    return (await db.execute(q)).scalars().all()


@router.post("", response_model=SomedayResponse, status_code=201)
async def create_someday(data: SomedayCreate, db: DbSession, current_user: CurrentUser):
    item = Someday(id=await next_id(Prefix.SOMEDAY, db), owner_id=current_user.id, **data.model_dump())
    db.add(item)
    return await save(db, item)


@router.get("/{item_id}", response_model=SomedayResponse)
async def get_someday(item_id: str, db: DbSession, current_user: CurrentUser):
    return await get_owned_or_404(db, Someday, item_id, current_user, LABEL)


@router.patch("/{item_id}", response_model=SomedayResponse)
async def update_someday(item_id: str, data: SomedayUpdate, db: DbSession, current_user: CurrentUser):
    item = await get_owned_or_404(db, Someday, item_id, current_user, LABEL)
    apply_patch(item, data)
    return await save(db, item)


@router.delete("/{item_id}", status_code=204)
async def remove_someday(item_id: str, db: DbSession, current_user: CurrentUser):
    item = await get_owned_or_404(db, Someday, item_id, current_user, LABEL)
    set_status(item, SomedayStatus.removed)
    await db.commit()


@router.post("/{item_id}/promote", response_model=SomedayResponse)
async def promote_someday(item_id: str, db: DbSession, current_user: CurrentUser):
    item = await get_owned_or_404(db, Someday, item_id, current_user, LABEL)
    set_status(item, SomedayStatus.promoted)
    return await save(db, item)
