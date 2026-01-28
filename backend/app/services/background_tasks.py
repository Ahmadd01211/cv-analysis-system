import asyncio
from pathlib import Path
from typing import Iterable
import logging

from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.future import select

from app.core.config import settings
from app.models.models import Candidate, Job, User
from app.services.file_handler import extract_text_from_file
from app.services.skill_compare import hybrid_score
from app.services.structured_parser import parse_structured_profile
from app.services.email_utils import send_analysis_complete

logger = logging.getLogger(__name__)


def _get_database_url():
    """Get properly formatted database URL for asyncpg."""
    database_url = (settings.database_url or "").strip()
    if database_url.startswith("postgres://"):
        database_url = database_url.replace("postgres://", "postgresql+asyncpg://", 1)
    elif database_url.startswith("postgresql+psycopg2://"):
        database_url = database_url.replace("postgresql+psycopg2://", "postgresql+asyncpg://", 1)
    elif database_url.startswith("postgresql+psycopg://"):
        database_url = database_url.replace("postgresql+psycopg://", "postgresql+asyncpg://", 1)
    elif database_url.startswith("postgresql://") and not database_url.startswith("postgresql+asyncpg://"):
        database_url = database_url.replace("postgresql://", "postgresql+asyncpg://", 1)
    return database_url


async def process_candidate_files(
    job_id: str,
    user_id: str,
    file_info: list[tuple[str, str]],
) -> None:
    """Process CV files in a standalone async context with its own DB connection.
    
    Args:
        job_id: The job ID
        user_id: The user ID
        file_info: List of tuples (saved_path, original_filename)
    """
    # Create a fresh engine and session for this event loop
    database_url = _get_database_url()
    engine = create_async_engine(database_url, echo=False)
    async_session_factory = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
    
    try:
        async with async_session_factory() as session:
            result = await session.execute(select(Job).where(Job.id == job_id, Job.user_id == user_id))
            job = result.scalar_one_or_none()
            if not job:
                logger.error(f"Job {job_id} not found for user {user_id}")
                return
            
            user_result = await session.execute(select(User).where(User.id == user_id))
            user = user_result.scalar_one_or_none()
            
            processed = []
            for file_path, original_filename in file_info:
                try:
                    path_obj = Path(file_path)
                    text = extract_text_from_file(path_obj)
                    if not text.strip():
                        logger.warning(f"Empty text extracted from {file_path}")
                        continue
                    
                    ats, present, missing = hybrid_score(job.description, text, job.skills_required)
                    structured = parse_structured_profile(text)
                    
                    # Use original filename for display, remove extension for name
                    original_name = Path(original_filename).stem
                    
                    candidate = Candidate(
                        job_id=job.id,
                        name=original_name,
                        cv_filename=original_filename,
                        cv_text=text,  # Store full CV content
                        skills_present=present,
                        skills_missing=missing,
                        ats_score=ats,
                        education=structured.get("education", []),
                        experience=structured.get("experience", []),
                        certifications=structured.get("certifications", []),
                        tools=structured.get("skills", []),
                    )
                    session.add(candidate)
                    processed.append(candidate)
                    logger.info(f"Processed CV: {original_filename}, ATS Score: {ats}")
                except Exception as e:
                    logger.error(f"Error processing {file_path}: {e}")
                    continue
            
            await session.commit()
            logger.info(f"Processed {len(processed)} CVs for job {job.title}")
            
            if user and user.email:
                try:
                    send_analysis_complete(user.email, job.title, len(processed))
                except Exception as e:
                    logger.error(f"Failed to send email: {e}")
    finally:
        await engine.dispose()


def schedule_cv_processing(job_id: str, user_id: str, file_info: Iterable[tuple[str, str]]) -> None:
    """Run CV processing synchronously in a new event loop (for background tasks).
    
    Args:
        job_id: The job ID
        user_id: The user ID
        file_info: Iterable of tuples (saved_path, original_filename)
    """
    # Convert to list to avoid consuming the iterator
    file_info_list = list(file_info) if not isinstance(file_info, list) else file_info
    logger.info(f"Starting CV processing for job {job_id} with {len(file_info_list)} files")
    
    # Run the async function in a new event loop since we're in a sync context
    asyncio.run(process_candidate_files(job_id, user_id, file_info_list))
