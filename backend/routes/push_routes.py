
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from backend.database.database import get_db
from backend.models.push_subscription import PushSubscription
from backend.schemas.push_subscription_schema import (
    PushSubscriptionCreate,
    PushSubscriptionResponse,
)
from backend.services.auth_service import get_current_user


router = APIRouter(
    prefix="/push",
    tags=["Web Push Notifications"],
)


# REGISTER BROWSER PUSH SUBSCRIPTION
@router.post(
    "/subscribe",
    response_model=PushSubscriptionResponse,
    status_code=status.HTTP_201_CREATED,
)
def subscribe_to_push(
    subscription_data: PushSubscriptionCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    endpoint = str(subscription_data.endpoint)

    existing_subscription = (
        db.query(PushSubscription)
        .filter(PushSubscription.endpoint == endpoint)
        .first()
    )

    if existing_subscription:
        if existing_subscription.user_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This browser subscription belongs to another account.",
            )

        existing_subscription.p256dh = subscription_data.keys.p256dh
        existing_subscription.auth = subscription_data.keys.auth

        try:
            db.commit()
            db.refresh(existing_subscription)
            return existing_subscription
        except Exception:
            db.rollback()
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Unable to update push subscription.",
            )

    new_subscription = PushSubscription(
        user_id=current_user.id,
        endpoint=endpoint,
        p256dh=subscription_data.keys.p256dh,
        auth=subscription_data.keys.auth,
    )

    try:
        db.add(new_subscription)
        db.commit()
        db.refresh(new_subscription)

        return new_subscription

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to save push subscription.",
        )


# UNREGISTER BROWSER PUSH SUBSCRIPTION
@router.delete("/unsubscribe")
def unsubscribe_from_push(
    endpoint: str,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    subscription = (
        db.query(PushSubscription)
        .filter(
            PushSubscription.endpoint == endpoint,
            PushSubscription.user_id == current_user.id,
        )
        .first()
    )

    if not subscription:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Push subscription not found.",
        )

    try:
        db.delete(subscription)
        db.commit()

        return {
            "message": "Push subscription removed successfully."
        }

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to remove push subscription.",
        )
