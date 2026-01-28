from datetime import datetime
from uuid import UUID
from pydantic import BaseModel, ConfigDict, EmailStr, Field


class TokenSchema(BaseModel):
    access_token: str
    token_type: str = "bearer"


class TokenPayload(BaseModel):
    sub: str
    role: str
    exp: int


class UserBase(BaseModel):
    email: EmailStr


class UserCreate(UserBase):
    password: str = Field(min_length=8, max_length=256)


class UserUpdate(BaseModel):
    email: EmailStr | None = None
    password: str | None = Field(default=None, min_length=8, max_length=256)


class PlanOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    name: str
    cv_limit: int
    price: float


class JobCreate(BaseModel):
    title: str
    description: str
    skills_required: list[str]


class JobBulkCreate(BaseModel):
    items: list[JobCreate]


class JobOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    title: str
    description: str
    skills_required: list[str]
    created_at: datetime


class CandidateOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    job_id: UUID
    name: str
    cv_filename: str | None
    cv_text: str | None
    skills_present: list[str]
    skills_missing: list[str]
    ats_score: float
    created_at: datetime
    education: list[str]
    experience: list[str]
    certifications: list[str]
    tools: list[str]
    notes: str | None = None
    status: str = "pending"


class CandidateUpdate(BaseModel):
    name: str | None = None
    notes: str | None = None
    status: str | None = None  # pending, shortlisted, rejected, interviewed


class BulkStatusUpdate(BaseModel):
    candidate_ids: list[UUID]
    status: str  # shortlisted, rejected


class JobTemplateCreate(BaseModel):
    name: str
    title: str
    description: str
    skills_required: list[str]


class JobTemplateOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    title: str
    description: str
    skills_required: list[str]
    created_at: datetime


class AuditLogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    action: str
    resource_type: str | None
    resource_id: str | None
    details: dict | None
    ip_address: str | None
    created_at: datetime


class PaymentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    provider: str
    status: str
    subscription_id: str | None
    created_at: datetime


class RecruiterAnalytics(BaseModel):
    cv_count: int
    top_missing_skills: list[list]
    average_ats: float
    current_usage: int
    jobs: list[dict]


class AdminAnalytics(BaseModel):
    cv_per_month: list[dict]
    usage_stats: list[dict]
    top_missing_skills: list[list]
