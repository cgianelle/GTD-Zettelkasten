from typing import Optional

from fastapi import APIRouter, Depends

from app.dependencies import CurrentUser, DbSession, get_current_active_user
from app.enums import ItemType, ProjectStatus
from app.models.project import Project
from app.schemas.project import ProjectCreate, ProjectResponse, ProjectUpdate
from app.services.crud import apply_patch, get_owned_or_404, save
from app.services.id_generator import Prefix, next_id
from app.services.lifecycle import utcnow
from app.services.query_filters import owned_by

router = APIRouter(prefix="/projects", tags=["projects"], dependencies=[Depends(get_current_active_user)])

LABEL = "Project"


@router.get("", response_model=list[ProjectResponse])
async def list_projects(
    db: DbSession,
    current_user: CurrentUser,
    status: Optional[ProjectStatus] = None,
    item_type: Optional[ItemType] = None,
    include_archived: bool = False,
):
    q = owned_by(Project, current_user)
    if status:
        q = q.where(Project.status == status)
    if item_type:
        q = q.where(Project.item_type == item_type)
    if not include_archived:
        q = q.where(Project.archived_at.is_(None))
    q = q.order_by(Project.priority.desc(), Project.created_at.desc())
    return (await db.execute(q)).scalars().all()


@router.post("", response_model=ProjectResponse, status_code=201)
async def create_project(data: ProjectCreate, db: DbSession, current_user: CurrentUser):
    prefix = Prefix.WORKING_GROUP if data.item_type == ItemType.working_group else Prefix.PROJECT
    project = Project(id=await next_id(prefix, db), owner_id=current_user.id, **data.model_dump())
    db.add(project)
    return await save(db, project)


@router.get("/{project_id}", response_model=ProjectResponse)
async def get_project(project_id: str, db: DbSession, current_user: CurrentUser):
    return await get_owned_or_404(db, Project, project_id, current_user, LABEL)


@router.patch("/{project_id}", response_model=ProjectResponse)
async def update_project(project_id: str, data: ProjectUpdate, db: DbSession, current_user: CurrentUser):
    project = await get_owned_or_404(db, Project, project_id, current_user, LABEL)
    apply_patch(project, data)
    return await save(db, project)


@router.delete("/{project_id}", status_code=204)
async def archive_project(project_id: str, db: DbSession, current_user: CurrentUser):
    project = await get_owned_or_404(db, Project, project_id, current_user, LABEL)
    project.archived_at = utcnow()
    project.status = ProjectStatus.abandoned
    await db.commit()
