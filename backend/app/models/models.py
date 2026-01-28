from sqlalchemy import (
    Column,
    String,
    Integer,
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Text,
    JSON,
    Uuid,
    func,
)
import uuid

from app.database.base import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email = Column(String(255), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255))
    google_id = Column(String(255), unique=True, nullable=True)
    role = Column(String(20), default="user")
    plan = Column(String(50), default="free")
    cv_allowance = Column(Integer, default=50)
    subscription_active = Column(Boolean, default=False)
    demo_used = Column(Integer, default=0)
    phone_verified = Column(Boolean, default=False)
    email_verified = Column(Boolean, default=False)
    email_verification_token = Column(String(255), nullable=True)
    device_fingerprint = Column(String(255), nullable=True)
    reset_token = Column(String(255), nullable=True)
    reset_token_exp = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class Plan(Base):
    __tablename__ = "plans"

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String(50), unique=True, nullable=False)
    cv_limit = Column(Integer, default=10)
    price = Column(Float, default=0.0)


class Job(Base):
    __tablename__ = "jobs"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(Uuid(as_uuid=True), ForeignKey("users.id"), nullable=False)
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=False)
    skills_required = Column(JSON, nullable=False, default=list)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class Candidate(Base):
    __tablename__ = "candidates"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    job_id = Column(Uuid(as_uuid=True), ForeignKey("jobs.id"), nullable=False)
    name = Column(String(255), nullable=False)
    cv_filename = Column(String(255))
    cv_text = Column(Text, nullable=True)  # Store full CV content
    skills_present = Column(JSON, nullable=False, default=list)
    skills_missing = Column(JSON, nullable=False, default=list)
    ats_score = Column(Float, default=0.0)
    education = Column(JSON, nullable=False, default=list)
    experience = Column(JSON, nullable=False, default=list)
    certifications = Column(JSON, nullable=False, default=list)
    tools = Column(JSON, nullable=False, default=list)
    notes = Column(Text, nullable=True)  # Recruiter notes
    status = Column(String(50), default="pending")  # pending, shortlisted, rejected, interviewed
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class JobTemplate(Base):
    __tablename__ = "job_templates"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(Uuid(as_uuid=True), ForeignKey("users.id"), nullable=False)
    name = Column(String(255), nullable=False)
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=False)
    skills_required = Column(JSON, nullable=False, default=list)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(Uuid(as_uuid=True), ForeignKey("users.id"), nullable=False)
    action = Column(String(100), nullable=False)  # e.g., "created_job", "uploaded_cv", "shortlisted_candidate"
    resource_type = Column(String(50), nullable=True)  # e.g., "job", "candidate"
    resource_id = Column(String(255), nullable=True)
    details = Column(JSON, nullable=True)  # Additional context
    ip_address = Column(String(50), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class Payment(Base):
    __tablename__ = "payments"

    id = Column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(Uuid(as_uuid=True), ForeignKey("users.id"), nullable=False)
    provider = Column(String(50))
    status = Column(String(50))
    subscription_id = Column(String(255))
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class DemoUsage(Base):
    __tablename__ = "demo_usage"

    id = Column(Integer, primary_key=True, autoincrement=True)
    email = Column(String(255), nullable=False)
    ip_address = Column(String(50))
    device_fingerprint = Column(String(255), nullable=True)
    used_at = Column(DateTime(timezone=True), server_default=func.now())


class Usage(Base):
    __tablename__ = "usage"

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(Uuid(as_uuid=True), ForeignKey("users.id"), nullable=False)
    month = Column(Integer, nullable=False)
    year = Column(Integer, nullable=False)
    cv_used = Column(Integer, default=0)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
