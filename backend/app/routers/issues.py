from typing import Optional

from fastapi import APIRouter, Depends

from app.dependencies import CurrentUser, DbSession, get_current_active_user
from app.enums import IssueStatus
from app.models.issue import Issue
from app.schemas.issue import IssueCreate, IssueResponse, IssueUpdate
from app.services.crud import apply_patch, get_owned_or_404, save
from app.services.id_generator import Prefix, next_id
from app.services.lifecycle import set_status
from app.services.query_filters import owned_by, with_status

router = APIRouter(prefix="/issues", tags=["issues"], dependencies=[Depends(get_current_active_user)])

LABEL = "Issue"


@router.get("", response_model=list[IssueResponse])
async def list_issues(
    db: DbSession,
    current_user: CurrentUser,
    project_id: Optional[str] = None,
    status: Optional[IssueStatus] = None,
):
    q = owned_by(Issue, current_user)
    if project_id:
        q = q.where(Issue.project_id == project_id)
    q = with_status(q, Issue, status, None)
    q = q.order_by(Issue.created_at.desc())
    return (await db.execute(q)).scalars().all()


@router.post("", response_model=IssueResponse, status_code=201)
async def create_issue(data: IssueCreate, db: DbSession, current_user: CurrentUser):
    issue = Issue(id=await next_id(Prefix.ISSUE, db), owner_id=current_user.id, **data.model_dump())
    set_status(issue, data.status)
    db.add(issue)
    return await save(db, issue)


@router.get("/{issue_id}", response_model=IssueResponse)
async def get_issue(issue_id: str, db: DbSession, current_user: CurrentUser):
    return await get_owned_or_404(db, Issue, issue_id, current_user, LABEL)


@router.patch("/{issue_id}", response_model=IssueResponse)
async def update_issue(issue_id: str, data: IssueUpdate, db: DbSession, current_user: CurrentUser):
    issue = await get_owned_or_404(db, Issue, issue_id, current_user, LABEL)
    apply_patch(issue, data)
    return await save(db, issue)


@router.delete("/{issue_id}", status_code=204)
async def delete_issue(issue_id: str, db: DbSession, current_user: CurrentUser):
    issue = await get_owned_or_404(db, Issue, issue_id, current_user, LABEL)
    await db.delete(issue)
    await db.commit()
