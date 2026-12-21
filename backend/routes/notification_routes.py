
import traceback

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from backend.database.database import get_db
from backend.models.notification import Notification
from backend.models.push_subscription import PushSubscription
from backend.schemas.notification_schema import (
    NotificationCreate,
    NotificationResponse,
    NotificationUpdate,
)
from backend.services.auth_service import get_current_user
from backend.services.push_service import send_push_notification


router = APIRouter(
    prefix="/notifications",
    tags=["Notifications"]
)


# CREATE NOTIFICATION AND SEND WEB PUSH
@router.post(
    "",
    response_model=NotificationResponse,
    status_code=status.HTTP_201_CREATED
)
def create_notification(
    request: NotificationCreate,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db)
):
    notification = Notification(
        user_id=current_user.id,
        title=request.title,
        message=request.message,
        notification_type=request.notification_type
    )

    try:
        db.add(notification)
        db.commit()
        db.refresh(notification)

        print("\n========== NOTIFICATION CREATED ==========")
        print(f"Notification ID: {notification.id}")
        print(f"User ID: {current_user.id}")
        print(f"Title: {notification.title}")

    except Exception as e:
        db.rollback()
        print("Notification Creation Error:", repr(e))
        raise HTTPException(
            status_code=500,
            detail="Unable to create notification."
        )

    # GET ALL PUSH SUBSCRIPTIONS FOR THIS USER
    subscriptions = (
        db.query(PushSubscription)
        .filter(PushSubscription.user_id == current_user.id)
        .all()
    )

    print(f"Registered push subscriptions: {len(subscriptions)}")

    # SEND WEB PUSH TO EACH REGISTERED BROWSER
    for subscription in subscriptions:

        subscription_info = {
            "endpoint": subscription.endpoint,
            "keys": {
                "p256dh": subscription.p256dh,
                "auth": subscription.auth,
            },
        }

        try:
            result = send_push_notification(
                subscription_info=subscription_info,
                title=notification.title,
                message=notification.message,
                notification_url="/",
            )

            print(
                f"Push sent successfully for subscription "
                f"{subscription.id}: {result}"
            )

        except Exception as e:
            print("\n========== WEB PUSH ERROR ==========")
            print(f"Subscription ID: {subscription.id}")
            print(f"Error: {repr(e)}")
            traceback.print_exc()
            print("====================================\n")

    print("==========================================\n")

    return notification


# GET USER NOTIFICATIONS
@router.get(
    "",
    response_model=list[NotificationResponse]
)
def get_notifications(
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return (
        db.query(Notification)
        .filter(Notification.user_id == current_user.id)
        .order_by(Notification.created_at.desc())
        .all()
    )


# GET UNREAD NOTIFICATION COUNT
@router.get("/unread-count")
def get_unread_count(
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db)
):
    count = (
        db.query(Notification)
        .filter(
            Notification.user_id == current_user.id,
            Notification.is_read.is_(False)
        )
        .count()
    )

    return {"unread_count": count}


# MARK ALL NOTIFICATIONS AS READ
@router.patch("/mark-all-read")
def mark_all_as_read(
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db)
):
    try:
        updated = (
            db.query(Notification)
            .filter(
                Notification.user_id == current_user.id,
                Notification.is_read.is_(False)
            )
            .update(
                {Notification.is_read: True},
                synchronize_session=False
            )
        )

        db.commit()

        return {
            "message": "Notifications marked as read.",
            "updated_count": updated
        }

    except Exception as e:
        db.rollback()
        print("Mark All Notifications Error:", repr(e))
        raise HTTPException(
            status_code=500,
            detail="Unable to update notifications."
        )


# MARK ONE NOTIFICATION AS READ OR UNREAD
@router.patch(
    "/{notification_id}",
    response_model=NotificationResponse
)
def update_notification(
    notification_id: int,
    request: NotificationUpdate,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db)
):
    notification = (
        db.query(Notification)
        .filter(
            Notification.id == notification_id,
            Notification.user_id == current_user.id
        )
        .first()
    )

    if notification is None:
        raise HTTPException(
            status_code=404,
            detail="Notification not found."
        )

    notification.is_read = request.is_read

    try:
        db.commit()
        db.refresh(notification)
        return notification

    except Exception as e:
        db.rollback()
        print("Notification Update Error:", repr(e))
        raise HTTPException(
            status_code=500,
            detail="Unable to update notification."
        )


# DELETE ONE NOTIFICATION
@router.delete("/{notification_id}")
def delete_notification(
    notification_id: int,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db)
):
    notification = (
        db.query(Notification)
        .filter(
            Notification.id == notification_id,
            Notification.user_id == current_user.id
        )
        .first()
    )

    if notification is None:
        raise HTTPException(
            status_code=404,
            detail="Notification not found."
        )

    try:
        db.delete(notification)
        db.commit()

        return {"message": "Notification deleted successfully."}

    except Exception as e:
        db.rollback()
        print("Notification Deletion Error:", repr(e))
        raise HTTPException(
            status_code=500,
            detail="Unable to delete notification."
        )


# DELETE ALL USER NOTIFICATIONS
@router.delete("")
def delete_all_notifications(
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db)
):
    try:
        deleted = (
            db.query(Notification)
            .filter(Notification.user_id == current_user.id)
            .delete(synchronize_session=False)
        )

        db.commit()

        return {
            "message": "All notifications deleted successfully.",
            "deleted_count": deleted
        }

    except Exception as e:
        db.rollback()
        print("Delete All Notifications Error:", repr(e))
        raise HTTPException(
            status_code=500,
            detail="Unable to delete notifications."
        )
