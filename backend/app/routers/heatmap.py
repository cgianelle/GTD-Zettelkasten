from datetime import datetime, timezone

from fastapi import APIRouter, Depends
from sqlalchemy import select, text

from app.dependencies import CurrentUser, DbSession, get_current_active_user
from app.models.project import Project
from app.schemas.heatmap import HeatmapEntry, HeatmapResponse
from app.services.heatmap_buckets import ResolvedPeriod, bucket_index, resolve_period

router = APIRouter(prefix="/heatmap", tags=["heatmap"], dependencies=[Depends(get_current_active_user)])

PROJECT_NAME_MAX = 60

# Every activity source, normalised to (project_id, created_at), scoped by owner.
ACTIVITY_SQL = text("""
    SELECT project_id, created_at
    FROM (
        SELECT unnest(project_ids) AS project_id, created_at
        FROM next_actions
        WHERE created_at >= :start_date AND owner_id = :owner_id

        UNION ALL

        SELECT unnest(project_ids) AS project_id, created_at
        FROM waiting_for
        WHERE created_at >= :start_date AND owner_id = :owner_id

        UNION ALL

        SELECT unnest(reference_ids) AS project_id, created_at
        FROM notes
        WHERE created_at >= :start_date AND owner_id = :owner_id

        UNION ALL

        SELECT project_id, created_at
        FROM agenda
        WHERE created_at >= :start_date AND owner_id = :owner_id
          AND project_id IS NOT NULL

        UNION ALL

        SELECT project_id, created_at
        FROM issues
        WHERE created_at >= :start_date AND owner_id = :owner_id
    ) t
    WHERE project_id = ANY(:project_ids)
""")


async def _active_projects(db, user) -> list[Project]:
    result = await db.execute(
        select(Project).where(Project.owner_id == user.id, Project.archived_at.is_(None))
    )
    return list(result.scalars().all())


async def _fetch_activity(db, user, projects: list[Project], start_date: datetime):
    result = await db.execute(ACTIVITY_SQL, {
        "start_date": start_date,
        "owner_id": user.id,
        "project_ids": [p.id for p in projects],
    })
    return result.fetchall()


def _count_per_bucket(projects: list[Project], rows, period: ResolvedPeriod) -> dict[str, list[int]]:
    counts = {p.id: [0] * len(period.bucket_starts) for p in projects}
    for project_id, created_at in rows:
        index = bucket_index(period.bucket_starts, created_at)
        if project_id in counts and index >= 0:
            counts[project_id][index] += 1
    return counts


def _build_entries(projects: list[Project], counts: dict[str, list[int]]) -> list[HeatmapEntry]:
    by_id = {p.id: p for p in projects}
    entries = [
        HeatmapEntry(
            project_id=project_id,
            project_name=by_id[project_id].name or by_id[project_id].objective[:PROJECT_NAME_MAX],
            item_type=by_id[project_id].item_type,
            status=by_id[project_id].status,
            total=sum(buckets),
            buckets=buckets,
        )
        for project_id, buckets in counts.items()
        if sum(buckets) > 0
    ]
    return sorted(entries, key=lambda entry: entry.total, reverse=True)


@router.get("", response_model=HeatmapResponse)
async def get_heatmap(db: DbSession, current_user: CurrentUser, period: str = "3m"):
    resolved = resolve_period(period, datetime.now(timezone.utc))
    projects = await _active_projects(db, current_user)
    if not projects:
        return HeatmapResponse(period=period, bucket_labels=resolved.bucket_labels, entries=[])

    rows = await _fetch_activity(db, current_user, projects, resolved.start_date)
    counts = _count_per_bucket(projects, rows, resolved)
    return HeatmapResponse(
        period=period,
        bucket_labels=resolved.bucket_labels,
        entries=_build_entries(projects, counts),
    )
