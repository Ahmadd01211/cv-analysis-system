from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from app.dependencies import get_db, get_current_user
from app.models.models import JobTemplate, Job, User, AuditLog
from app.schemas.models import JobTemplateCreate, JobTemplateOut, JobOut

router = APIRouter(prefix="/templates", tags=["templates"])


@router.get("/", response_model=list[JobTemplateOut])
async def list_templates(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[JobTemplateOut]:
    """List all job templates for the current user."""
    result = await db.execute(
        select(JobTemplate).where(JobTemplate.user_id == current_user.id)
    )
    return result.scalars().all()


@router.post("/", response_model=JobTemplateOut)
async def create_template(
    payload: JobTemplateCreate,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> JobTemplateOut:
    """Create a new job template."""
    template = JobTemplate(
        user_id=current_user.id,
        name=payload.name,
        title=payload.title,
        description=payload.description,
        skills_required=payload.skills_required,
    )
    db.add(template)
    
    # Log the action
    db.add(AuditLog(
        user_id=current_user.id,
        action="created_template",
        resource_type="job_template",
        details={"name": payload.name},
        ip_address=request.client.host if request.client else None
    ))
    
    await db.commit()
    await db.refresh(template)
    return template


@router.get("/{template_id}", response_model=JobTemplateOut)
async def get_template(
    template_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> JobTemplateOut:
    """Get a specific template."""
    result = await db.execute(
        select(JobTemplate).where(
            JobTemplate.id == template_id,
            JobTemplate.user_id == current_user.id
        )
    )
    template = result.scalar_one_or_none()
    if not template:
        raise HTTPException(404, "Template not found")
    return template


@router.put("/{template_id}", response_model=JobTemplateOut)
async def update_template(
    template_id: str,
    payload: JobTemplateCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> JobTemplateOut:
    """Update a job template."""
    result = await db.execute(
        select(JobTemplate).where(
            JobTemplate.id == template_id,
            JobTemplate.user_id == current_user.id
        )
    )
    template = result.scalar_one_or_none()
    if not template:
        raise HTTPException(404, "Template not found")
    
    template.name = payload.name
    template.title = payload.title
    template.description = payload.description
    template.skills_required = payload.skills_required
    
    await db.commit()
    await db.refresh(template)
    return template


@router.delete("/{template_id}")
async def delete_template(
    template_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, str]:
    """Delete a job template."""
    result = await db.execute(
        select(JobTemplate).where(
            JobTemplate.id == template_id,
            JobTemplate.user_id == current_user.id
        )
    )
    template = result.scalar_one_or_none()
    if not template:
        raise HTTPException(404, "Template not found")
    
    await db.delete(template)
    await db.commit()
    return {"detail": "Template deleted"}


@router.post("/{template_id}/create-job", response_model=JobOut)
async def create_job_from_template(
    template_id: str,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> JobOut:
    """Create a new job from a template."""
    result = await db.execute(
        select(JobTemplate).where(
            JobTemplate.id == template_id,
            JobTemplate.user_id == current_user.id
        )
    )
    template = result.scalar_one_or_none()
    if not template:
        raise HTTPException(404, "Template not found")
    
    # Check job limits for free users
    if current_user.plan == "free":
        from sqlalchemy import func
        q = await db.execute(select(func.count(Job.id)).where(Job.user_id == current_user.id))
        total = q.scalar_one()
        if total >= 5:
            raise HTTPException(403, "Free plan limit: 5 jobs. Upgrade for more.")
    
    job = Job(
        user_id=current_user.id,
        title=template.title,
        description=template.description,
        skills_required=template.skills_required,
    )
    db.add(job)
    
    # Log the action
    db.add(AuditLog(
        user_id=current_user.id,
        action="created_job_from_template",
        resource_type="job",
        details={"template_name": template.name},
        ip_address=request.client.host if request.client else None
    ))
    
    await db.commit()
    await db.refresh(job)
    return job


@router.post("/save-from-job/{job_id}", response_model=JobTemplateOut)
async def save_job_as_template(
    job_id: str,
    template_name: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> JobTemplateOut:
    """Save an existing job as a template."""
    result = await db.execute(
        select(Job).where(Job.id == job_id, Job.user_id == current_user.id)
    )
    job = result.scalar_one_or_none()
    if not job:
        raise HTTPException(404, "Job not found")
    
    template = JobTemplate(
        user_id=current_user.id,
        name=template_name,
        title=job.title,
        description=job.description,
        skills_required=job.skills_required,
    )
    db.add(template)
    await db.commit()
    await db.refresh(template)
    return template
