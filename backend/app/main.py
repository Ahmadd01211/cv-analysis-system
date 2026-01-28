from contextlib import asynccontextmanager
from datetime import datetime

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.future import select
from sqlalchemy import text

from app.core.config import settings
from app.database.base import Base
from app.database.session import engine, async_session
from app.models.models import Plan
from app.routers import auth, jobs, candidates, payments, admin, templates, audit
from app.utils.logger import log_request


@asynccontextmanager
async def lifespan(app: FastAPI):
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    await _ensure_default_plans()
    yield


app = FastAPI(title="Recruiter CV Analyzer", lifespan=lifespan)

allowed_origins = [origin.strip() for origin in settings.allowed_hosts.split(",") if origin.strip() and origin != "*"]
if not allowed_origins:
    allowed_origins = ["*"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.middleware("http")
async def log_middleware(request: Request, call_next):
    log_request(request)
    return await call_next(request)


@app.get("/health")
async def health_check():
    """Health check endpoint for monitoring."""
    db_status = "healthy"
    try:
        async with async_session() as session:
            await session.execute(text("SELECT 1"))
    except Exception as e:
        db_status = f"unhealthy: {str(e)}"
    
    return {
        "status": "healthy" if db_status == "healthy" else "degraded",
        "timestamp": datetime.utcnow().isoformat(),
        "database": db_status,
        "version": "1.0.0",
    }


async def _ensure_default_plans():
    plan_definitions = [
        {"name": "free", "cv_limit": 3, "price": 0.0},
        {"name": "pro", "cv_limit": 1000, "price": 99.0},
        {"name": "enterprise", "cv_limit": 10000, "price": 249.0},
    ]
    async with async_session() as session:
        for plan_data in plan_definitions:
            query = await session.execute(select(Plan).where(Plan.name == plan_data["name"]))
            plan = query.scalar_one_or_none()
            if not plan:
                session.add(Plan(**plan_data))
        await session.commit()

app.include_router(auth.router)
app.include_router(jobs.router)
app.include_router(candidates.router)
app.include_router(payments.router)
app.include_router(admin.router)
app.include_router(templates.router)
app.include_router(audit.router)
