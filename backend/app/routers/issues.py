from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.dependencies import get_current_active_user, get_db
from app.models.issue import Issue
from app.models.user import User
from app.schemas.issue import IssueCreate, IssueResponse, IssueUpdate
from app.services.id_generator import next_id

router = APIRouter(prefix="/issues", tags=["issues"], dependencies=[Depends(get_current_active_user)])


@router.get("", response_model=list[IssueResponse])
async def list_issues(
    project_id: Optional[str] = None,
    status: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    q = select(Issue).where(Issue.owner_id == current_user.id)
    if project_id:
        q = q.where(Issue.project_id == project_id)
    if status:
        q = q.where(Issue.status == status)
    q = q.order_by(Issue.created_at.desc())
    result = await db.execute(q)
    return result.scalars().all()


@router.post("", response_model=IssueResponse, status_code=201)
async def create_issue(
    data: IssueCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    entity_id = await next_id("iss", db)
    issue = Issue(id=entity_id, owner_id=current_user.id, **data.model_dump())
    db.add(issue)
    await db.commit()
    await db.refresh(issue)
    return issue


@router.get("/{issue_id}", response_model=IssueResponse)
async def get_issue(
    issue_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    issue = await db.get(Issue, issue_id)
    if not issue or issue.owner_id != current_user.id:
        raise HTTPException(status_code=404, detail="Issue not found")
    return issue


@router.patch("/{issue_id}", response_model=IssueResponse)
async def update_issue(
    issue_id: str,
    data: IssueUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    issue = await db.get(Issue, issue_id)
    if not issue or issue.owner_id != current_user.id:
        raise HTTPException(status_code=404, detail="Issue not found")
    update_data = data.model_dump(exclude_none=True)
    for field, value in update_data.items():
        setattr(issue, field, value)
    if "status" in update_data and update_data["status"] == "done" and issue.resolved_at is None:
        issue.resolved_at = datetime.now(timezone.utc)
    elif "status" in update_data and update_data["status"] != "done":
        issue.resolved_at = None
    await db.commit()
    await db.refresh(issue)
    return issue


@router.delete("/{issue_id}", status_code=204)
async def delete_issue(
    issue_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    issue = await db.get(Issue, issue_id)
    if not issue or issue.owner_id != current_user.id:
        raise HTTPException(status_code=404, detail="Issue not found")
    await db.delete(issue)
    await db.commit()
