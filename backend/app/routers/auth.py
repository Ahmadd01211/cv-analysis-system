import uuid
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Header, Form
from fastapi.security import OAuth2PasswordRequestForm
from pydantic import EmailStr
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy.exc import IntegrityError

from app.dependencies import get_db
from app.models.models import User
from app.schemas.models import UserCreate, TokenSchema, UserUpdate
from app.utils.auth import hash_password, verify_password, create_access_token, needs_rehash
from app.services.google_auth import verify_google_token
from app.services.email_utils import send_password_reset, send_verification_email
from app.dependencies import get_current_user

router = APIRouter(prefix="/auth", tags=["auth"])


def _create_token_response(user: User) -> TokenSchema:
    token = create_access_token({"sub": user.email, "role": user.role})
    return TokenSchema(access_token=token)


@router.post("/register", response_model=TokenSchema)
async def register(
    email: EmailStr = Form(...),
    password: str = Form(...),
    device_fingerprint: str | None = Header(None),
    db: AsyncSession = Depends(get_db),
) -> TokenSchema:
    user_create = UserCreate(email=email, password=password)
    verification_token = str(uuid.uuid4())
    user = User(
        email=user_create.email,
        hashed_password=hash_password(user_create.password),
        plan="free",
        cv_allowance=50,
        device_fingerprint=device_fingerprint,
        email_verified=False,
        email_verification_token=verification_token,
    )
    db.add(user)
    try:
        await db.commit()
        await db.refresh(user)
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status_code=400, detail="Email already registered")
    # Send verification email (non-blocking)
    try:
        send_verification_email(user.email, verification_token)
    except Exception:
        pass  # Don't block registration if email fails
    return _create_token_response(user)


@router.post("/login", response_model=TokenSchema)
async def login(
    form_data: OAuth2PasswordRequestForm = Depends(),
    device_fingerprint: str | None = Header(None),
    db: AsyncSession = Depends(get_db),
) -> TokenSchema:
    # OAuth2PasswordRequestForm uses the field name "username".
    user_login = UserCreate(email=form_data.username, password=form_data.password)
    result = await db.execute(select(User).where(User.email == user_login.email))
    user = result.scalar_one_or_none()
    if not user or not user.hashed_password:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    if not verify_password(user_login.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid credentials")

    if needs_rehash(user.hashed_password):
        user.hashed_password = hash_password(user_login.password)
        await db.commit()
    if device_fingerprint:
        user.device_fingerprint = device_fingerprint
        await db.commit()
    return _create_token_response(user)


@router.post("/google", response_model=TokenSchema)
async def google_login(
    payload: dict[str, str],
    device_fingerprint: str | None = Header(None),
    db: AsyncSession = Depends(get_db),
) -> TokenSchema:
    token = payload.get("token")
    if not token:
        raise HTTPException(status_code=400, detail="Missing Google token")
    try:
        info = verify_google_token(token)
    except ValueError:
        raise HTTPException(status_code=401, detail="Invalid Google token")
    result = await db.execute(select(User).where(User.google_id == info["google_id"]))
    user = result.scalar_one_or_none()
    if not user:
        result = await db.execute(select(User).where(User.email == info["email"]))
        user = result.scalar_one_or_none()
        if not user:
            user = User(
                email=info["email"],
                google_id=info["google_id"],
                plan="free",
                cv_allowance=50,
                device_fingerprint=device_fingerprint,
            )
            db.add(user)
        else:
            user.google_id = info["google_id"]
            if device_fingerprint:
                user.device_fingerprint = device_fingerprint
        await db.commit()
        await db.refresh(user)
    return _create_token_response(user)


@router.post("/verify-email")
async def verify_email(
    token: str = Form(...),
    db: AsyncSession = Depends(get_db),
) -> dict[str, str]:
    """Verify user's email address using the token sent via email."""
    result = await db.execute(select(User).where(User.email_verification_token == token))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(400, "Invalid verification token")
    if user.email_verified:
        return {"detail": "Email already verified"}
    user.email_verified = True
    user.email_verification_token = None
    await db.commit()
    return {"detail": "Email verified successfully"}


@router.post("/resend-verification")
async def resend_verification(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, str]:
    """Resend verification email to current user."""
    if current_user.email_verified:
        return {"detail": "Email already verified"}
    token = str(uuid.uuid4())
    current_user.email_verification_token = token
    await db.commit()
    try:
        send_verification_email(current_user.email, token)
    except Exception:
        raise HTTPException(500, "Failed to send verification email")
    return {"detail": "Verification email sent"}


@router.post("/forgot-password")
async def forgot_password(
    email: EmailStr = Form(...),
    db: AsyncSession = Depends(get_db),
) -> dict[str, str]:
    result = await db.execute(select(User).where(User.email == email))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(404, "User not found")
    token = str(uuid.uuid4())
    user.reset_token = token
    user.reset_token_exp = datetime.now(timezone.utc) + timedelta(hours=1)
    await db.commit()
    send_password_reset(email, token)
    return {"detail": "Password reset email sent"}


@router.post("/reset-password")
async def reset_password(
    token: str = Form(...),
    password: str = Form(..., min_length=8, max_length=256),
    db: AsyncSession = Depends(get_db),
) -> dict[str, str]:
    result = await db.execute(select(User).where(User.reset_token == token))
    user = result.scalar_one_or_none()
    if not user or not user.reset_token_exp or user.reset_token_exp < datetime.now(timezone.utc):
        raise HTTPException(400, "Invalid or expired token")
    user.hashed_password = hash_password(password)
    user.reset_token = None
    user.reset_token_exp = None
    await db.commit()
    return {"detail": "Password updated"}


@router.put("/me")
async def update_profile(
    payload: UserUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, str]:
    if payload.email:
        current_user.email = payload.email
    if payload.password:
        current_user.hashed_password = hash_password(payload.password)
    await db.commit()
    return {"detail": "Profile updated"}


@router.post("/phone/verify")
async def verify_phone(
    payload: dict[str, str],
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, str]:
    code = payload.get("code")
    if code != "0000":
        raise HTTPException(400, "Invalid verification code")
    current_user.phone_verified = True
    await db.commit()
    return {"detail": "Phone verified"}


@router.get("/me")
async def me(current_user: User = Depends(get_current_user)) -> dict:
    return {
        "email": current_user.email,
        "role": current_user.role,
        "plan": current_user.plan,
        "cv_allowance": current_user.cv_allowance,
        "demo_used": current_user.demo_used,
        "subscription_active": current_user.subscription_active,
        "email_verified": current_user.email_verified,
        "created_at": current_user.created_at.isoformat() if current_user.created_at else None
    }


@router.delete("/me")
async def delete_account(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, str]:
    await db.delete(current_user)
    await db.commit()
    return {"detail": "Account deleted"}
