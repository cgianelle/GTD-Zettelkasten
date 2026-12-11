from datetime import datetime, timedelta, timezone
from collections import defaultdict
from typing import Optional

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.dependencies import get_current_active_user, get_db
from app.models.project import Project
from app.models.user import User

router = APIRouter(prefix="/heatmap", tags=["heatmap"], dependencies=[Depends(get_current_active_user)])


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


def _subtract_months(dt: datetime, months: int) -> datetime:
    total = dt.year * 12 + (dt.month - 1) - months
    year, month_0 = divmod(total, 12)
    return dt.replace(year=year, month=month_0 + 1, day=1, hour=0, minute=0, second=0, microsecond=0)


def _floor_to_monday(dt: datetime) -> datetime:
    return (dt - timedelta(days=dt.weekday())).replace(hour=0, minute=0, second=0, microsecond=0)


def _compute_buckets(now: datetime, use_weeks: bool, n_buckets: int) -> list[tuple[datetime, str]]:
    buckets = []
    for i in range(n_buckets - 1, -1, -1):
        if use_weeks:
            ref = now - timedelta(weeks=i)
            start = _floor_to_monday(ref)
            label = start.strftime("W%V %Y")
        else:
            total = now.year * 12 + (now.month - 1) - i
            year, month_0 = divmod(total, 12)
            start = now.replace(year=year, month=month_0 + 1, day=1,
                                hour=0, minute=0, second=0, microsecond=0)
            label = start.strftime("%b %Y")
        buckets.append((start, label))
    return buckets


@router.get("", response_model=HeatmapResponse)
async def get_heatmap(
    period: str = "3m",
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    now = datetime.now(timezone.utc)

    if period == "this_week":
        # Rolling Mon–Fri: Monday of the current week through today (or Fri if weekend)
        monday = _floor_to_monday(now)
        # Buckets are Mon, Tue, Wed, Thu, Fri of this week
        workdays = [monday + timedelta(days=d) for d in range(5)]
        bucket_list = [(d, d.strftime("%a %-d %b")) for d in workdays]
        bucket_labels = [label for _, label in bucket_list]
        bucket_starts = [start for start, _ in bucket_list]
        n_buckets = 5
        start_date = monday
    elif period == "4w":
        n_buckets, use_weeks = 4, True
        start_date = _floor_to_monday(now - timedelta(weeks=4))
        bucket_list = _compute_buckets(now, use_weeks, n_buckets)
        bucket_labels = [label for _, label in bucket_list]
        bucket_starts = [start for start, _ in bucket_list]
    elif period == "6m":
        n_buckets, use_weeks = 6, False
        start_date = _subtract_months(now, 6)
        bucket_list = _compute_buckets(now, use_weeks, n_buckets)
        bucket_labels = [label for _, label in bucket_list]
        bucket_starts = [start for start, _ in bucket_list]
    elif period == "12m":
        n_buckets, use_weeks = 12, False
        start_date = _subtract_months(now, 12)
        bucket_list = _compute_buckets(now, use_weeks, n_buckets)
        bucket_labels = [label for _, label in bucket_list]
        bucket_starts = [start for start, _ in bucket_list]
    else:  # "3m" default
        n_buckets, use_weeks = 3, False
        start_date = _subtract_months(now, 3)
        bucket_list = _compute_buckets(now, use_weeks, n_buckets)
        bucket_labels = [label for _, label in bucket_list]
        bucket_starts = [start for start, _ in bucket_list]

    # Get all active projects for this user
    proj_result = await db.execute(
        select(Project).where(
            Project.owner_id == current_user.id,
            Project.archived_at.is_(None),
        )
    )
    projects = proj_result.scalars().all()
    if not projects:
        return HeatmapResponse(period=period, bucket_labels=bucket_labels, entries=[])

    project_id_list = [p.id for p in projects]

    # Union all activity sources, joining on project membership
    sql = text("""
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

    result = await db.execute(sql, {
        "start_date": start_date,
        "owner_id": current_user.id,
        "project_ids": project_id_list,
    })
    rows = result.fetchall()

    # Bucket counts per project
    counts: dict[str, list[int]] = {p.id: [0] * n_buckets for p in projects}

    for project_id, created_at in rows:
        if project_id not in counts:
            continue
        if created_at.tzinfo is None:
            created_at = created_at.replace(tzinfo=timezone.utc)
        # Find the rightmost bucket whose start <= created_at
        bi = -1
        for i in range(n_buckets - 1, -1, -1):
            bucket_start = bucket_starts[i]
            if bucket_start.tzinfo is None:
                bucket_start = bucket_start.replace(tzinfo=timezone.utc)
            if created_at >= bucket_start:
                bi = i
                break
        if bi >= 0:
            counts[project_id][bi] += 1

    project_map = {p.id: p for p in projects}
    entries = []
    for pid, bucket_counts in counts.items():
        total = sum(bucket_counts)
        if total == 0:
            continue
        p = project_map[pid]
        entries.append(HeatmapEntry(
            project_id=pid,
            project_name=p.name or p.objective[:60],
            item_type=p.item_type,
            status=p.status,
            total=total,
            buckets=bucket_counts,
        ))

    entries.sort(key=lambda e: e.total, reverse=True)
    return HeatmapResponse(period=period, bucket_labels=bucket_labels, entries=entries)
