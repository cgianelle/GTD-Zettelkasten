from fastapi import APIRouter, Depends

from app.dependencies import CurrentUser, DbSession, get_current_active_user
from app.enums import InboxStatus
from app.models.inbox import Inbox
from app.schemas.inbox import InboxCreate, InboxResponse, InboxUpdate
from app.services.crud import apply_patch, get_owned_or_404, save
from app.services.id_generator import Prefix, next_id
from app.services.lifecycle import set_status
from app.services.query_filters import owned_by, with_status

router = APIRouter(prefix="/inbox", tags=["inbox"], dependencies=[Depends(get_current_active_user)])

LABEL = "Inbox item"


@router.get("", response_model=list[InboxResponse])
async def list_inbox(db: DbSession, current_user: CurrentUser, include_processed: bool = False):
    q = owned_by(Inbox, current_user)
    q = with_status(q, Inbox, None, None if include_processed else InboxStatus.open)
    q = q.order_by(Inbox.created_at.desc())
    return (await db.execute(q)).scalars().all()


@router.post("", response_model=InboxResponse, status_code=201)
async def create_inbox(data: InboxCreate, db: DbSession, current_user: CurrentUser):
    item = Inbox(id=await next_id(Prefix.INBOX, db), owner_id=current_user.id, **data.model_dump())
    set_status(item, data.status)
    db.add(item)
    return await save(db, item)


@router.get("/{item_id}", response_model=InboxResponse)
async def get_inbox(item_id: str, db: DbSession, current_user: CurrentUser):
    return await get_owned_or_404(db, Inbox, item_id, current_user, LABEL)


@router.patch("/{item_id}", response_model=InboxResponse)
async def update_inbox(item_id: str, data: InboxUpdate, db: DbSession, current_user: CurrentUser):
    item = await get_owned_or_404(db, Inbox, item_id, current_user, LABEL)
    apply_patch(item, data)
    return await save(db, item)


@router.post("/{item_id}/process", response_model=InboxResponse)
async def process_inbox(item_id: str, db: DbSession, current_user: CurrentUser):
    item = await get_owned_or_404(db, Inbox, item_id, current_user, LABEL)
    set_status(item, InboxStatus.processed)
    return await save(db, item)


@router.delete("/{item_id}", status_code=204)
async def remove_inbox(item_id: str, db: DbSession, current_user: CurrentUser):
    item = await get_owned_or_404(db, Inbox, item_id, current_user, LABEL)
    set_status(item, InboxStatus.removed)
    await db.commit()
