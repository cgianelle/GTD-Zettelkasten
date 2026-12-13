"""Import endpoints: accept markdown files, return a preview, and on commit persist them."""
from typing import Optional

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from pydantic import BaseModel

from app.dependencies import CurrentUser, DbSession, get_current_active_user
from app.services.import_service import commit_import as persist_import
from app.services.importer import ImportPreview, parse_all

router = APIRouter(prefix="/import", tags=["import"], dependencies=[Depends(get_current_active_user)])

MAX_UPLOAD_BYTES = 5 * 1024 * 1024


class PreviewSummary(BaseModel):
    projects: int
    actions: int
    waiting_for: int
    someday: int
    inbox: int
    agenda: int
    warnings: list[str]


class CommitResult(BaseModel):
    projects_imported: int
    projects_skipped: int
    actions_imported: int
    waiting_for_imported: int
    someday_imported: int
    inbox_imported: int
    agenda_imported: int
    project_id_map: dict[str, str] = {}
    warnings: list[str]


async def _read_optional(upload: Optional[UploadFile]) -> Optional[str]:
    if upload is None or upload.filename == "":
        return None
    content = await upload.read(MAX_UPLOAD_BYTES + 1)
    if len(content) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail=f"{upload.filename} exceeds {MAX_UPLOAD_BYTES // (1024 * 1024)} MB")
    if b"\x00" in content:
        raise HTTPException(status_code=400, detail=f"{upload.filename} is not a text file")
    return content.decode("utf-8", errors="replace")


async def read_uploads(
    projects: Optional[UploadFile] = File(None),
    actions: Optional[UploadFile] = File(None),
    agendas: Optional[UploadFile] = File(None),
    waiting_for: Optional[UploadFile] = File(None),
    someday: Optional[UploadFile] = File(None),
    inbox: Optional[UploadFile] = File(None),
) -> dict[str, str]:
    uploads = {
        "projects": projects,
        "actions": actions,
        "agendas": agendas,
        "waiting_for": waiting_for,
        "someday": someday,
        "inbox": inbox,
    }
    contents = {key: await _read_optional(upload) for key, upload in uploads.items()}
    return {key: content for key, content in contents.items() if content}


@router.post("/preview", response_model=PreviewSummary)
async def preview_import(files: dict[str, str] = Depends(read_uploads)):
    preview: ImportPreview = parse_all(files)
    return PreviewSummary(
        projects=len(preview.projects),
        actions=len(preview.actions),
        waiting_for=len(preview.waiting_for),
        someday=len(preview.someday),
        inbox=len(preview.inbox),
        agenda=len(preview.agenda),
        warnings=preview.all_warnings,
    )


@router.post("/commit", response_model=CommitResult)
async def commit_import(
    db: DbSession,
    current_user: CurrentUser,
    files: dict[str, str] = Depends(read_uploads),
):
    outcome = await persist_import(db, current_user, parse_all(files))
    return CommitResult(**vars(outcome))
