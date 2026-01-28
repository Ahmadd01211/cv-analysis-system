from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from app.dependencies import get_db, get_current_user
from app.models.models import User, Payment
from app.services.stripe_service import create_checkout_session, construct_event

router = APIRouter(prefix="/payment", tags=["payment"])


@router.post("/checkout")
async def checkout(
    payload: dict[str, str],
    current_user: User = Depends(get_current_user),
) -> dict[str, str]:
    price_id = payload.get("price_id")
    success_url = payload.get("success_url")
    cancel_url = payload.get("cancel_url")
    if not price_id or not success_url or not cancel_url:
        raise HTTPException(400, "price_id, success_url and cancel_url are required")
    session_url = create_checkout_session(current_user.email, price_id, success_url, cancel_url)
    return {"url": session_url}


@router.post("/webhook")
async def webhook(request: Request, db: AsyncSession = Depends(get_db)) -> dict[str, str]:
    payload = await request.body()
    sig = request.headers.get("stripe-signature")
    if not sig:
        raise HTTPException(400, "Missing signature header")
    event = construct_event(payload, sig)
    if event.type == "checkout.session.completed":
        data = event.data.object
        email = data.customer_details.email
        subscription_id = data.subscription
        result = await db.execute(select(User).where(User.email == email))
        user = result.scalar_one_or_none()
        if user:
            user.subscription_active = True
            user.plan = "pro"
            user.cv_allowance = 1000
            payment = Payment(
                user_id=user.id,
                provider="stripe",
                status="completed",
                subscription_id=subscription_id,
            )
            db.add(payment)
            await db.commit()
    elif event.type == "customer.subscription.deleted":
        data = event.data.object
        customer_email = data.metadata.get("email")
        result = await db.execute(select(User).where(User.email == customer_email))
        user = result.scalar_one_or_none()
        if user:
            user.subscription_active = False
            user.plan = "free"
            user.cv_allowance = 50
            await db.commit()
    return {"detail": "received"}