import csv
import io
from pathlib import Path
from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, UploadFile, HTTPException, BackgroundTasks, Header, Request, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy import func, or_, and_

from app.dependencies import get_db, get_current_user
from app.models.models import Candidate, Job, Usage, User, AuditLog
from app.schemas.models import CandidateOut, RecruiterAnalytics, CandidateUpdate, BulkStatusUpdate
from app.services.file_handler import validate_and_save, extract_text_from_file
from app.services.skill_compare import hybrid_score
from app.services.zip_handler import extract_zip, cleanup_paths
from app.services.background_tasks import schedule_cv_processing
from app.services.analytics_utils import compute_recruiter_metrics
from app.services.fraud_utils import can_use_demo, record_demo_usage
from app.services.email_utils import send_fraud_notification

router = APIRouter(prefix="/candidates", tags=["candidates"])


async def _ensure_job_owner(job_id: str, current_user_id, db: AsyncSession) -> Job:
    result = await db.execute(select(Job).where(Job.id == job_id, Job.user_id == current_user_id))
    job = result.scalar_one_or_none()
    if not job:
        raise HTTPException(404, "Job not found")
    return job


async def _update_usage(user_id, db: AsyncSession, increment: int = 1) -> None:
    now = datetime.utcnow()
    month = now.month
    year = now.year
    result = await db.execute(
        select(Usage).where(Usage.user_id == user_id, Usage.month == month, Usage.year == year)
    )
    usage = result.scalar_one_or_none()
    if not usage:
        usage = Usage(user_id=user_id, month=month, year=year, cv_used=increment)
        db.add(usage)
    else:
        usage.cv_used += increment
    await db.commit()


@router.post("/upload/{job_id}", response_model=dict)
async def upload_candidates(
    job_id: str,
    files: list[UploadFile],
    request: Request,
    background_tasks: BackgroundTasks,
    device_fingerprint: str | None = Header(None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, str]:
    job = await _ensure_job_owner(job_id, current_user.id, db)
    ip_address = request.client.host if request.client else "unknown"
    # Admins bypass all usage limits
    if current_user.role != "admin" and current_user.plan == "free":
        allowed = await can_use_demo(current_user.email, ip_address, device_fingerprint, db)
        if not allowed:
            try:
                send_fraud_notification(current_user.email, "Demo limits breached")
            except Exception:
                pass  # Don't let email failures block the response
            raise HTTPException(403, "Demo limits reached")
    # Store tuples of (saved_path, original_filename)
    saved_files: list[tuple[str, str]] = []
    to_cleanup: list[Path] = []
    for uploaded in files:
        path, original_name = validate_and_save(uploaded)
        if path.suffix.lower() == ".zip":
            extracted = extract_zip(path)
            for extracted_path in extracted:
                # For zip files, use the extracted filename as the original name
                saved_files.append((str(extracted_path), extracted_path.name))
                to_cleanup.append(extracted_path)
        else:
            saved_files.append((str(path), original_name))
            to_cleanup.append(path)
    if not saved_files:
        raise HTTPException(400, "No valid documents provided")
    background_tasks.add_task(schedule_cv_processing, job.id, current_user.id, saved_files)
    # Only track demo usage for non-admin free users
    if current_user.role != "admin" and current_user.plan == "free":
        await record_demo_usage(
            current_user.email,
            ip_address,
            device_fingerprint,
            db,
            cv_count=len(saved_files),
        )
    background_tasks.add_task(cleanup_paths, to_cleanup)
    # Still track usage for analytics (but admins won't be limited)
    await _update_usage(current_user.id, db, increment=len(saved_files))
    return {"detail": "CV analysis started. Results will appear shortly."}


@router.get("/{job_id}", response_model=list[CandidateOut])
async def list_candidates(
    job_id: str,
    search: Optional[str] = Query(None, description="Search by candidate name"),
    status: Optional[str] = Query(None, description="Filter by status: pending, shortlisted, rejected, interviewed"),
    min_score: Optional[float] = Query(None, description="Minimum ATS score"),
    max_score: Optional[float] = Query(None, description="Maximum ATS score"),
    skill: Optional[str] = Query(None, description="Filter by skill (present in candidate)"),
    sort_by: Optional[str] = Query("ats_score", description="Sort by: ats_score, name, created_at"),
    sort_order: Optional[str] = Query("desc", description="Sort order: asc, desc"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[CandidateOut]:
    """List candidates with search and filter options."""
    await _ensure_job_owner(job_id, current_user.id, db)
    
    query = select(Candidate).where(Candidate.job_id == job_id)
    
    # Apply filters
    if search:
        query = query.where(Candidate.name.ilike(f"%{search}%"))
    if status:
        query = query.where(Candidate.status == status)
    if min_score is not None:
        query = query.where(Candidate.ats_score >= min_score)
    if max_score is not None:
        query = query.where(Candidate.ats_score <= max_score)
    
    result = await db.execute(query)
    candidates = result.scalars().all()
    
    # Filter by skill (JSON field)
    if skill:
        skill_lower = skill.lower()
        candidates = [c for c in candidates if any(skill_lower in s.lower() for s in (c.skills_present or []))]
    
    # Sort
    reverse = sort_order == "desc"
    if sort_by == "name":
        candidates = sorted(candidates, key=lambda c: c.name.lower(), reverse=reverse)
    elif sort_by == "created_at":
        candidates = sorted(candidates, key=lambda c: c.created_at, reverse=reverse)
    else:
        candidates = sorted(candidates, key=lambda c: c.ats_score, reverse=reverse)
    
    return candidates


@router.get("/{job_id}/candidate/{candidate_id}", response_model=CandidateOut)
async def get_candidate(
    job_id: str,
    candidate_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> CandidateOut:
    """Get a single candidate's full details."""
    await _ensure_job_owner(job_id, current_user.id, db)
    result = await db.execute(
        select(Candidate).where(Candidate.id == candidate_id, Candidate.job_id == job_id)
    )
    candidate = result.scalar_one_or_none()
    if not candidate:
        raise HTTPException(404, "Candidate not found")
    return candidate


@router.delete("/{job_id}/candidate/{candidate_id}")
async def delete_candidate(
    job_id: str,
    candidate_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, str]:
    """Delete a candidate from a job."""
    await _ensure_job_owner(job_id, current_user.id, db)
    result = await db.execute(
        select(Candidate).where(Candidate.id == candidate_id, Candidate.job_id == job_id)
    )
    candidate = result.scalar_one_or_none()
    if not candidate:
        raise HTTPException(404, "Candidate not found")
    await db.delete(candidate)
    await db.commit()
    return {"detail": "Candidate deleted"}


@router.put("/{job_id}/candidate/{candidate_id}", response_model=CandidateOut)
async def update_candidate(
    job_id: str,
    candidate_id: str,
    payload: CandidateUpdate,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> CandidateOut:
    """Update candidate details (name, notes, status)."""
    await _ensure_job_owner(job_id, current_user.id, db)
    result = await db.execute(
        select(Candidate).where(Candidate.id == candidate_id, Candidate.job_id == job_id)
    )
    candidate = result.scalar_one_or_none()
    if not candidate:
        raise HTTPException(404, "Candidate not found")
    
    if payload.name is not None:
        candidate.name = payload.name
    if payload.notes is not None:
        candidate.notes = payload.notes
    if payload.status is not None:
        if payload.status not in ["pending", "shortlisted", "rejected", "interviewed"]:
            raise HTTPException(400, "Invalid status")
        candidate.status = payload.status
    
    # Log the action
    db.add(AuditLog(
        user_id=current_user.id,
        action="updated_candidate",
        resource_type="candidate",
        resource_id=str(candidate_id),
        details={"changes": payload.model_dump(exclude_none=True)},
        ip_address=request.client.host if request.client else None
    ))
    
    await db.commit()
    await db.refresh(candidate)
    return candidate


@router.post("/{job_id}/bulk-status")
async def bulk_update_status(
    job_id: str,
    payload: BulkStatusUpdate,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, int]:
    """Update status for multiple candidates at once."""
    await _ensure_job_owner(job_id, current_user.id, db)
    
    if payload.status not in ["shortlisted", "rejected", "pending", "interviewed"]:
        raise HTTPException(400, "Invalid status")
    
    updated = 0
    for cid in payload.candidate_ids:
        result = await db.execute(
            select(Candidate).where(Candidate.id == cid, Candidate.job_id == job_id)
        )
        candidate = result.scalar_one_or_none()
        if candidate:
            candidate.status = payload.status
            updated += 1
    
    # Log bulk action
    db.add(AuditLog(
        user_id=current_user.id,
        action=f"bulk_{payload.status}",
        resource_type="candidates",
        resource_id=job_id,
        details={"count": updated, "candidate_ids": [str(cid) for cid in payload.candidate_ids]},
        ip_address=request.client.host if request.client else None
    ))
    
    await db.commit()
    return {"updated": updated}


@router.get("/{job_id}/compare")
async def compare_candidates(
    job_id: str,
    ids: str = Query(..., description="Comma-separated candidate IDs to compare"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[dict]:
    """Compare multiple candidates side by side."""
    await _ensure_job_owner(job_id, current_user.id, db)
    
    candidate_ids = [id.strip() for id in ids.split(",")]
    if len(candidate_ids) < 2:
        raise HTTPException(400, "Need at least 2 candidates to compare")
    if len(candidate_ids) > 5:
        raise HTTPException(400, "Maximum 5 candidates can be compared at once")
    
    candidates = []
    for cid in candidate_ids:
        result = await db.execute(
            select(Candidate).where(Candidate.id == cid, Candidate.job_id == job_id)
        )
        candidate = result.scalar_one_or_none()
        if candidate:
            candidates.append({
                "id": str(candidate.id),
                "name": candidate.name,
                "ats_score": candidate.ats_score,
                "status": candidate.status,
                "skills_present": candidate.skills_present,
                "skills_missing": candidate.skills_missing,
                "education": candidate.education,
                "experience": candidate.experience,
                "certifications": candidate.certifications,
                "tools": candidate.tools,
                "notes": candidate.notes,
            })
    
    return candidates


@router.get("/{job_id}/export")
async def export_candidates(
    job_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    await _ensure_job_owner(job_id, current_user.id, db)
    result = await db.execute(select(Candidate).where(Candidate.job_id == job_id))
    rows = result.scalars().all()
    stream = io.StringIO()
    writer = csv.writer(stream)
    writer.writerow(["Name", "ATS Score", "Skills Present", "Skills Missing"])
    for row in rows:
        writer.writerow([row.name, row.ats_score, ", ".join(row.skills_present), ", ".join(row.skills_missing)])
    stream.seek(0)
    return StreamingResponse(stream, media_type="text/csv", headers={"Content-Disposition": "attachment; filename=candidates.csv"})


@router.get("/usage/me")
async def my_usage(
    db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)
) -> dict:
    now = datetime.utcnow()
    result = await db.execute(
        select(Usage).where(
            Usage.user_id == current_user.id,
            Usage.month == now.month,
            Usage.year == now.year,
        )
    )
    usage = result.scalar_one_or_none()
    return {
        "cv_used": usage.cv_used if usage else 0,
        "cv_limit": current_user.cv_allowance,
        "plan": current_user.plan,
    }


@router.get("/analytics", response_model=RecruiterAnalytics)
async def recruiter_analytics(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> RecruiterAnalytics:
    return await compute_recruiter_metrics(current_user.id, db)
