from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from app.dependencies import get_db, get_admin_user
from app.models.models import DemoUsage, User, Payment, Usage
from app.schemas.models import AdminAnalytics
from app.services.analytics_utils import compute_admin_metrics

router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/users")
async def list_users(db: AsyncSession = Depends(get_db), admin: User = Depends(get_admin_user)) -> list[dict]:
    results = await db.execute(select(User))
    return [
        {
            "id": str(user.id),
            "email": user.email,
            "role": user.role,
            "plan": user.plan,
            "is_admin": user.role == "admin",
            "subscription_active": user.subscription_active,
            "demo_used": user.demo_used,
            "created_at": user.created_at.isoformat() if user.created_at else None,
        }
        for user in results.scalars().all()
    ]


@router.post("/users/{user_id}/plan")
async def update_plan(
    user_id: str,
    payload: dict[str, str | int | bool],
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(get_admin_user),
) -> dict[str, str]:
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(404, "User not found")
    plan_name = payload.get("plan_name")
    if plan_name:
        user.plan = plan_name
    if "cv_allowance" in payload:
        user.cv_allowance = int(payload["cv_allowance"])
    if "subscription_active" in payload:
        user.subscription_active = bool(payload["subscription_active"])
    await db.commit()
    return {"detail": "Plan updated"}


@router.post("/users/{user_id}/status")
async def toggle_activation(
    user_id: str,
    payload: dict[str, bool],
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(get_admin_user),
) -> dict[str, str]:
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(404, "User not found")
    user.subscription_active = payload.get("active", False)
    await db.commit()
    return {"detail": "User status updated"}


@router.get("/payments")
async def list_payments(db: AsyncSession = Depends(get_db), admin: User = Depends(get_admin_user)) -> list[dict]:
    results = await db.execute(select(Payment))
    return [
        {
            "id": str(payment.id),
            "user_id": str(payment.user_id),
            "status": payment.status,
            "subscription_id": payment.subscription_id,
            "created_at": payment.created_at.isoformat() if payment.created_at else None,
        }
        for payment in results.scalars().all()
    ]


@router.get("/usage")
async def list_usage(db: AsyncSession = Depends(get_db), admin: User = Depends(get_admin_user)) -> list[dict]:
    results = await db.execute(select(Usage))
    return [
        {
            "user_id": str(usage.user_id),
            "month": usage.month,
            "year": usage.year,
            "cv_used": usage.cv_used,
            "updated_at": usage.updated_at.isoformat() if usage.updated_at else None,
        }
        for usage in results.scalars().all()
    ]


@router.get("/analytics", response_model=AdminAnalytics)
async def admin_analytics(
    db: AsyncSession = Depends(get_db), admin: User = Depends(get_admin_user)
) -> AdminAnalytics:
    return await compute_admin_metrics(db)


@router.get("/fraud")
async def fraud_monitoring(db: AsyncSession = Depends(get_db), admin: User = Depends(get_admin_user)) -> list[dict]:
    results = await db.execute(select(DemoUsage))
    return [
        {
            "email": entry.email,
            "ip": entry.ip_address,
            "device": entry.device_fingerprint,
            "timestamp": entry.used_at.isoformat(),
        }
        for entry in results.scalars().all()
    ]


@router.post("/users/{user_id}/promote")
async def promote_to_admin(
    user_id: str,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(get_admin_user),
) -> dict[str, str]:
    """Promote a user to admin. Only existing admins can do this."""
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(404, "User not found")
    if user.role == "admin":
        raise HTTPException(400, "User is already an admin")
    user.role = "admin"
    await db.commit()
    return {"detail": f"User {user.email} promoted to admin"}


@router.post("/users/{user_id}/demote")
async def demote_from_admin(
    user_id: str,
    db: AsyncSession = Depends(get_db),
    admin: User = Depends(get_admin_user),
) -> dict[str, str]:
    """Remove admin privileges from a user. Cannot demote yourself."""
    if str(admin.id) == user_id:
        raise HTTPException(400, "Cannot demote yourself")
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(404, "User not found")
    if user.role != "admin":
        raise HTTPException(400, "User is not an admin")
    user.role = "user"
    await db.commit()
    return {"detail": f"User {user.email} demoted from admin"}