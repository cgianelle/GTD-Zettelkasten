"""Pure date/bucket arithmetic for the activity heatmap (no database, no clock)."""
from bisect import bisect_right
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Callable

WORKDAYS = 5


def subtract_months(dt: datetime, months: int) -> datetime:
    total = dt.year * 12 + (dt.month - 1) - months
    year, month_0 = divmod(total, 12)
    return dt.replace(year=year, month=month_0 + 1, day=1, hour=0, minute=0, second=0, microsecond=0)


def floor_to_monday(dt: datetime) -> datetime:
    return (dt - timedelta(days=dt.weekday())).replace(hour=0, minute=0, second=0, microsecond=0)


def compute_buckets(now: datetime, use_weeks: bool, n_buckets: int) -> list[tuple[datetime, str]]:
    """Oldest-to-newest ``(bucket_start, label)`` pairs ending with the bucket containing ``now``."""
    buckets = []
    for i in range(n_buckets - 1, -1, -1):
        if use_weeks:
            start = floor_to_monday(now - timedelta(weeks=i))
            label = start.strftime("W%V %Y")
        else:
            start = subtract_months(now, i)
            label = start.strftime("%b %Y")
        buckets.append((start, label))
    return buckets


@dataclass(frozen=True)
class ResolvedPeriod:
    start_date: datetime
    bucket_starts: list[datetime]
    bucket_labels: list[str]


def _this_week(now: datetime) -> ResolvedPeriod:
    """Rolling Mon-Fri of the current week."""
    monday = floor_to_monday(now)
    days = [monday + timedelta(days=offset) for offset in range(WORKDAYS)]
    labels = [f"{d:%a} {d.day} {d:%b}" for d in days]
    return ResolvedPeriod(monday, days, labels)


def _bucketed(use_weeks: bool, n_buckets: int, start: Callable[[datetime], datetime]):
    def resolve(now: datetime) -> ResolvedPeriod:
        buckets = compute_buckets(now, use_weeks, n_buckets)
        return ResolvedPeriod(start(now), [s for s, _ in buckets], [label for _, label in buckets])

    return resolve


PERIODS: dict[str, Callable[[datetime], ResolvedPeriod]] = {
    "this_week": _this_week,
    "4w": _bucketed(True, 4, lambda now: floor_to_monday(now - timedelta(weeks=4))),
    "3m": _bucketed(False, 3, lambda now: subtract_months(now, 3)),
    "6m": _bucketed(False, 6, lambda now: subtract_months(now, 6)),
    "12m": _bucketed(False, 12, lambda now: subtract_months(now, 12)),
}
DEFAULT_PERIOD = "3m"


def resolve_period(period: str, now: datetime) -> ResolvedPeriod:
    return PERIODS.get(period, PERIODS[DEFAULT_PERIOD])(now)


def _as_utc(moment: datetime) -> datetime:
    return moment if moment.tzinfo else moment.replace(tzinfo=timezone.utc)


def bucket_index(bucket_starts: list[datetime], moment: datetime) -> int:
    """Index of the rightmost bucket starting at or before ``moment``; -1 if it predates them all."""
    return bisect_right([_as_utc(s) for s in bucket_starts], _as_utc(moment)) - 1
