from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from app.models.models import DemoUsage

DEMO_LIMIT = 50


async def record_demo_usage(
    email: str,
    ip_address: str,
    device_fingerprint: str | None,
    db: AsyncSession,
    cv_count: int = 1,
) -> None:
    # Store one row per CV analyzed during the free demo.
    safe_count = max(int(cv_count), 1)
    for _ in range(safe_count):
        db.add(
            DemoUsage(
                email=email,
                ip_address=ip_address,
                device_fingerprint=device_fingerprint,
            )
        )
    await db.commit()


async def can_use_demo(
    email: str,
    ip_address: str,
    device_fingerprint: str | None,
    db: AsyncSession,
) -> bool:
    email_query = await db.execute(select(DemoUsage).where(DemoUsage.email == email))
    if len(email_query.scalars().all()) >= DEMO_LIMIT:
        return False
    if device_fingerprint:
        device_q = await db.execute(
            select(DemoUsage).where(DemoUsage.device_fingerprint == device_fingerprint)
        )
        if device_q.scalars().first() is not None:
            return False
    if ip_address:
        ip_q = await db.execute(select(DemoUsage).where(DemoUsage.ip_address == ip_address))
        if ip_q.scalars().first() is not None:
            return False
    return True
