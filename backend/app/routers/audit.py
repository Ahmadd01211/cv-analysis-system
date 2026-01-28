from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy import desc
from typing import Optional

from app.dependencies import get_db, get_current_user
from app.models.models import AuditLog, User
from app.schemas.models import AuditLogOut

router = APIRouter(prefix="/audit", tags=["audit"])


@router.get("/", response_model=list[AuditLogOut])
async def list_audit_logs(
    action: Optional[str] = Query(None, description="Filter by action type"),
    resource_type: Optional[str] = Query(None, description="Filter by resource type"),
    limit: int = Query(50, le=200, description="Maximum number of logs to return"),
    offset: int = Query(0, description="Number of logs to skip"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[AuditLogOut]:
    """List audit logs for the current user."""
    query = select(AuditLog).where(AuditLog.user_id == current_user.id)
    
    if action:
        query = query.where(AuditLog.action == action)
    if resource_type:
        query = query.where(AuditLog.resource_type == resource_type)
    
    query = query.order_by(desc(AuditLog.created_at)).offset(offset).limit(limit)
    
    result = await db.execute(query)
    return result.scalars().all()


@router.get("/actions")
async def list_action_types(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[str]:
    """Get list of unique action types in user's audit logs."""
    result = await db.execute(
        select(AuditLog.action)
        .where(AuditLog.user_id == current_user.id)
        .distinct()
    )
    return [row[0] for row in result.all()]


@router.get("/summary")
async def audit_summary(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    """Get summary of user's activity."""
    from sqlalchemy import func
    from datetime import datetime, timedelta
    
    # Count by action type
    action_counts = await db.execute(
        select(AuditLog.action, func.count(AuditLog.id))
        .where(AuditLog.user_id == current_user.id)
        .group_by(AuditLog.action)
    )
    
    # Recent activity (last 7 days)
    week_ago = datetime.utcnow() - timedelta(days=7)
    recent = await db.execute(
        select(func.count(AuditLog.id))
        .where(AuditLog.user_id == current_user.id, AuditLog.created_at >= week_ago)
    )
    
    return {
        "action_counts": {row[0]: row[1] for row in action_counts.all()},
        "recent_activity_count": recent.scalar_one(),
    }
