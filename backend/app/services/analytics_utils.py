from collections import Counter
from datetime import datetime
from typing import Iterable

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy import func

from app.models.models import Candidate, Job, Usage


def summarize_missing_skills(candidates: Iterable[Candidate]) -> list[tuple[str, int]]:
    counter = Counter()
    for candidate in candidates:
        counter.update(candidate.skills_missing or [])
    return counter.most_common(5)


async def compute_recruiter_metrics(user_id: str, db: AsyncSession) -> dict:
    now = datetime.utcnow()
    month = now.month
    year = now.year
    result = await db.execute(
        select(Job).where(Job.user_id == user_id)
    )
    jobs = result.scalars().all()
    job_ids = [job.id for job in jobs]
    if not job_ids:
        return {"cv_count": 0, "top_missing_skills": [], "average_ats": 0.0, "jobs": []}
    candidate_query = await db.execute(select(Candidate).where(Candidate.job_id.in_(job_ids)))
    candidates = candidate_query.scalars().all()
    avg_ats = (
        sum(c.ats_score for c in candidates) / len(candidates)
        if candidates
        else 0.0
    )
    missing = summarize_missing_skills(candidates)
    usage_query = await db.execute(
        select(Usage).where(
            Usage.user_id == user_id,
            Usage.month == month,
            Usage.year == year,
        )
    )
    usage = usage_query.scalar_one_or_none()
    return {
        "cv_count": len(candidates),
        "top_missing_skills": missing,
        "average_ats": avg_ats,
        "current_usage": usage.cv_used if usage else 0,
        "jobs": [
            {
                "id": str(job.id),
                "title": job.title,
                "ats_average": (
                    sum(c.ats_score for c in candidates if c.job_id == job.id) /
                    len([c for c in candidates if c.job_id == job.id])
                    if any(c.job_id == job.id for c in candidates)
                    else 0.0
                ),
                "candidates": len([c for c in candidates if c.job_id == job.id]),
            }
            for job in jobs
        ],
    }


async def compute_admin_metrics(db: AsyncSession) -> dict:
    cv_per_month_query = await db.execute(
        select(func.date_trunc("month", Candidate.created_at).label("month"), func.count(Candidate.id))
        .group_by("month")
        .order_by("month")
    )
    usage_query = await db.execute(select(Usage))
    usage = usage_query.scalars().all()
    top_missing = await db.execute(select(Candidate.skills_missing))
    missing = Counter()
    for row in top_missing.scalars().all():
        if row:
            missing.update(row)
    return {
        "cv_per_month": [{"month": row.month.strftime("%Y-%m"), "count": row[1]} for row in cv_per_month_query.all()],
        "usage_stats": [{"user_id": str(entry.user_id), "cv_used": entry.cv_used} for entry in usage],
        "top_missing_skills": missing.most_common(10),
    }
