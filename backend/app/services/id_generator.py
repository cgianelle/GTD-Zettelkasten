from dataclasses import dataclass
from typing import Optional

from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.id_sequence import IdSequence


class Prefix:
    """ID prefixes, one per entity kind."""

    PROJECT = "p"
    WORKING_GROUP = "wg"
    ACTION = "a"
    WAITING_FOR = "w"
    NOTE = "n"
    SOMEDAY = "s"
    INBOX = "i"
    AGENDA = "ag"
    ISSUE = "iss"


@dataclass(frozen=True)
class SequenceSource:
    prefix: str
    table: str
    where: Optional[str] = None


# Single registry of where each prefix's IDs live; sync_sequences is generated from it.
SEQUENCE_SOURCES = (
    SequenceSource(Prefix.PROJECT, "projects", "item_type = 'project'"),
    SequenceSource(Prefix.WORKING_GROUP, "projects", "item_type = 'working_group'"),
    SequenceSource(Prefix.ACTION, "next_actions"),
    SequenceSource(Prefix.WAITING_FOR, "waiting_for"),
    SequenceSource(Prefix.NOTE, "notes"),
    SequenceSource(Prefix.SOMEDAY, "someday"),
    SequenceSource(Prefix.INBOX, "inbox"),
    SequenceSource(Prefix.AGENDA, "agenda"),
    SequenceSource(Prefix.ISSUE, "issues"),
)


def format_id(prefix: str, number: int) -> str:
    return f"{prefix}{str(number).zfill(3)}"


async def reserve_ids(prefix: str, count: int, db: AsyncSession) -> list[str]:
    """Reserve ``count`` consecutive IDs with one row lock.

    Uses SELECT FOR UPDATE to prevent concurrent duplicates; the lock is held until the
    caller's transaction ends. Must be called within an active transaction.
    """
    if count == 0:
        return []
    result = await db.execute(
        select(IdSequence).where(IdSequence.prefix == prefix).with_for_update()
    )
    seq = result.scalar_one()
    first = seq.last_val + 1
    seq.last_val += count
    await db.flush()
    return [format_id(prefix, number) for number in range(first, first + count)]


async def next_id(prefix: str, db: AsyncSession) -> str:
    return (await reserve_ids(prefix, 1, db))[0]


async def sync_sequences(db: AsyncSession) -> None:
    """After a bulk import that inserts raw IDs, move each counter up to the highest number in use.

    Runs in the caller's transaction so data and counters commit (or roll back) together.
    """
    for source in SEQUENCE_SOURCES:
        conditions = [f"id ~ '^{source.prefix}[0-9]+$'"]
        if source.where:
            conditions.append(source.where)
        query = (
            "SELECT MAX(CAST(REGEXP_REPLACE(id, '[^0-9]', '', 'g') AS INTEGER)) "
            f"FROM {source.table} WHERE " + " AND ".join(conditions)
        )
        max_val = (await db.execute(text(query))).scalar()
        if max_val is None:
            continue
        seq = (
            await db.execute(
                select(IdSequence).where(IdSequence.prefix == source.prefix).with_for_update()
            )
        ).scalar_one()
        if max_val > seq.last_val:
            seq.last_val = max_val
            await db.flush()
