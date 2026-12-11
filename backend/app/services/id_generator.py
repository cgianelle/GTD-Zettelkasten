from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.id_sequence import IdSequence


async def next_id(prefix: str, db: AsyncSession) -> str:
    """
    Generate the next sequential ID for the given prefix.
    Uses SELECT FOR UPDATE to prevent concurrent duplicates.
    Must be called within an active transaction.
    """
    result = await db.execute(
        select(IdSequence)
        .where(IdSequence.prefix == prefix)
        .with_for_update()
    )
    seq = result.scalar_one()
    seq.last_val += 1
    await db.flush()
    num = str(seq.last_val).zfill(3)
    return f"{prefix}{num}"


async def sync_sequences(db: AsyncSession) -> None:
    """
    After a bulk import that inserts raw IDs, resync the sequence counters
    to the max numeric suffix found in each table.
    """
    from sqlalchemy import text

    queries = {
        "p":  "SELECT MAX(CAST(REGEXP_REPLACE(id, '[^0-9]', '', 'g') AS INTEGER)) FROM projects WHERE item_type='project' AND id LIKE 'p%'",
        "wg": "SELECT MAX(CAST(REGEXP_REPLACE(id, '[^0-9]', '', 'g') AS INTEGER)) FROM projects WHERE item_type='working_group' AND id LIKE 'wg%'",
        "a":  "SELECT MAX(CAST(REGEXP_REPLACE(id, '[^0-9]', '', 'g') AS INTEGER)) FROM next_actions WHERE id LIKE 'a%'",
        "w":  "SELECT MAX(CAST(REGEXP_REPLACE(id, '[^0-9]', '', 'g') AS INTEGER)) FROM waiting_for WHERE id LIKE 'w%'",
        "n":  "SELECT MAX(CAST(REGEXP_REPLACE(id, '[^0-9]', '', 'g') AS INTEGER)) FROM notes WHERE id LIKE 'n%'",
        "s":  "SELECT MAX(CAST(REGEXP_REPLACE(id, '[^0-9]', '', 'g') AS INTEGER)) FROM someday WHERE id LIKE 's%'",
        "i":  "SELECT MAX(CAST(REGEXP_REPLACE(id, '[^0-9]', '', 'g') AS INTEGER)) FROM inbox WHERE id LIKE 'i%'",
    }

    for prefix, query in queries.items():
        result = await db.execute(text(query))
        max_val = result.scalar()
        if max_val is not None:
            seq_result = await db.execute(
                select(IdSequence).where(IdSequence.prefix == prefix).with_for_update()
            )
            seq = seq_result.scalar_one()
            if max_val > seq.last_val:
                seq.last_val = max_val
                await db.flush()
