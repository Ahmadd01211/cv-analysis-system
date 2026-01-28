from fastapi import APIRouter, Depends, Header, HTTPException, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy import func, delete

from app.dependencies import get_db, get_current_user
from app.models.models import Job, User, DemoUsage, Candidate
from app.schemas.models import JobCreate, JobOut, JobBulkCreate

router = APIRouter(prefix="/jobs", tags=["jobs"])


@router.get("/", response_model=list[JobOut])
async def list_jobs(
    db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)
) -> list[JobOut]:
    results = await db.execute(select(Job).where(Job.user_id == current_user.id))
    return [JobOut.model_validate(job) for job in results.scalars().all()]


@router.get("/{job_id}", response_model=JobOut)
async def get_job(
    job_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> JobOut:
    result = await db.execute(select(Job).where(Job.id == job_id, Job.user_id == current_user.id))
    job = result.scalar_one_or_none()
    if not job:
        raise HTTPException(404, "Job not found")
    return JobOut.model_validate(job)


@router.post("/", response_model=JobOut)
async def create_job(
    payload: JobCreate,
    request: Request,
    device_fingerprint: str | None = Header(None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
 ) -> JobOut:
    if current_user.plan == "free":
        q = await db.execute(select(func.count(Job.id)).where(Job.user_id == current_user.id))
        total = q.scalar_one()
        if total >= 5:
            raise HTTPException(403, "Free plan limit: 5 jobs. Upgrade for more.")
    job = Job(
        user_id=current_user.id,
        title=payload.title,
        description=payload.description,
        skills_required=payload.skills_required,
    )
    db.add(job)
    if current_user.plan == "free":
        ip = request.client.host if request.client else "demo"
        db.add(
            DemoUsage(
                email=current_user.email,
                ip_address=ip,
                device_fingerprint=device_fingerprint,
            )
        )
    await db.commit()
    await db.refresh(job)
    return JobOut.model_validate(job)


@router.post("/bulk")
async def bulk_job_create(
    payload: JobBulkCreate,
    device_fingerprint: str | None = Header(None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, int]:
    jobs = []
    for item in payload.items:
        if current_user.plan == "free" and len(jobs) >= 1:
            break
        jobs.append(
            Job(
                user_id=current_user.id,
                title=item.title,
                description=item.description,
                skills_required=item.skills_required,
            )
        )
    if not jobs:
        raise HTTPException(400, "No jobs available for creation under current plan")
    db.add_all(jobs)
    await db.commit()
    return {"created": len(jobs)}


@router.put("/{job_id}", response_model=JobOut)
async def update_job(
    job_id: str,
    payload: JobCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> JobOut:
    result = await db.execute(select(Job).where(Job.id == job_id, Job.user_id == current_user.id))
    job = result.scalar_one_or_none()
    if not job:
        raise HTTPException(404, "Job not found")
    job.title = payload.title
    job.description = payload.description
    job.skills_required = payload.skills_required
    await db.commit()
    await db.refresh(job)
    return JobOut.model_validate(job)


@router.delete("/{job_id}")
async def delete_job(
    job_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, str]:
    result = await db.execute(select(Job).where(Job.id == job_id, Job.user_id == current_user.id))
    job = result.scalar_one_or_none()
    if not job:
        raise HTTPException(404, "Job not found")
    # Delete all candidates associated with this job first
    await db.execute(delete(Candidate).where(Candidate.job_id == job_id))
    await db.delete(job)
    await db.commit()
    return {"detail": "Job deleted"}
