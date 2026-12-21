
from datetime import datetime, timezone, timedelta, time

from sqlalchemy import func
from sqlalchemy.orm import Session

from backend.models.user import User
from backend.models.conversation import Conversation
from backend.models.message import Message
from backend.models.report_analysis import ReportAnalysis


# --------------------------------------------------
# USER CRUD OPERATIONS
# --------------------------------------------------

# CREATE: Add a new user to the database
def create_user(
    db: Session,
    full_name: str,
    email: str,
    hashed_password: str
):
    new_user = User(
        full_name=full_name,
        email=email,
        hashed_password=hashed_password
    )

    try:
        db.add(new_user)
        db.commit()
        db.refresh(new_user)
        return new_user
    except Exception:
        db.rollback()
        raise


# READ: Find a user using their email
def get_user_by_email(db: Session, email: str):
    return db.query(User).filter(User.email == email).first()


# READ: Find a user using their ID
def get_user_by_id(db: Session, user_id: int):
    return db.query(User).filter(User.id == user_id).first()


# --------------------------------------------------
# CONVERSATION CRUD OPERATIONS
# --------------------------------------------------

# CREATE: Create a new conversation for a user
def create_conversation(
    db: Session,
    user_id: int,
    title: str = "New Conversation"
):
    new_conversation = Conversation(
        user_id=user_id,
        title=title
    )

    try:
        db.add(new_conversation)
        db.commit()
        db.refresh(new_conversation)
        return new_conversation
    except Exception:
        db.rollback()
        raise


# READ: Get all conversations belonging to a user
def get_user_conversations(db: Session, user_id: int):
    return (
        db.query(Conversation)
        .filter(Conversation.user_id == user_id)
        .order_by(Conversation.updated_at.desc())
        .all()
    )


# READ: Get a specific conversation belonging to a user
def get_conversation_by_id(
    db: Session,
    conversation_id: int,
    user_id: int
):
    return (
        db.query(Conversation)
        .filter(
            Conversation.id == conversation_id,
            Conversation.user_id == user_id
        )
        .first()
    )


# DELETE: Delete a conversation belonging to a user
def delete_conversation(
    db: Session,
    conversation_id: int,
    user_id: int
):
    conversation = get_conversation_by_id(
        db,
        conversation_id,
        user_id
    )

    if conversation is None:
        return False

    try:
        db.delete(conversation)
        db.commit()
        return True
    except Exception:
        db.rollback()
        raise


# --------------------------------------------------
# MESSAGE CRUD OPERATIONS
# --------------------------------------------------

# CREATE: Save a user or assistant message
def create_message(
    db: Session,
    conversation_id: int,
    role: str,
    content: str
):
    if role not in ("user", "assistant"):
        raise ValueError("Role must be 'user' or 'assistant'.")

    new_message = Message(
        conversation_id=conversation_id,
        role=role,
        content=content
    )

    try:
        db.add(new_message)
        db.commit()
        db.refresh(new_message)

        # Update the conversation's last activity time
        conversation = (
            db.query(Conversation)
            .filter(Conversation.id == conversation_id)
            .first()
        )

        if conversation:
            conversation.updated_at = datetime.now(timezone.utc)
            db.commit()

        return new_message

    except Exception:
        db.rollback()
        raise


# READ: Retrieve all messages in a conversation
def get_conversation_messages(
    db: Session,
    conversation_id: int
):
    return (
        db.query(Message)
        .filter(Message.conversation_id == conversation_id)
        .order_by(Message.created_at.asc(), Message.id.asc())
        .all()
    )


# --------------------------------------------------
# DASHBOARD ACTIVITY
# --------------------------------------------------

# READ: Get the logged-in user's chat and PDF activity
# for the last seven calendar days.
def get_user_activity(
    db: Session,
    user_id: int
):
    today = datetime.now(timezone.utc).date()

    # Include today and the previous six days.
    start_date = today - timedelta(days=6)

    start_datetime = datetime.combine(
        start_date,
        time.min,
        tzinfo=timezone.utc
    )

    # Count only messages sent by the user.
    chat_results = (
        db.query(
            func.date(Message.created_at).label("activity_date"),
            func.count(Message.id).label("total")
        )
        .join(
            Conversation,
            Message.conversation_id == Conversation.id
        )
        .filter(
            Conversation.user_id == user_id,
            Message.role == "user",
            Message.created_at >= start_datetime
        )
        .group_by(
            func.date(Message.created_at)
        )
        .all()
    )

    # Count successfully completed PDF analyses.
    report_results = (
        db.query(
            func.date(ReportAnalysis.created_at).label("activity_date"),
            func.count(ReportAnalysis.id).label("total")
        )
        .filter(
            ReportAnalysis.user_id == user_id,
            ReportAnalysis.created_at >= start_datetime
        )
        .group_by(
            func.date(ReportAnalysis.created_at)
        )
        .all()
    )

    # Convert query results into date-to-count dictionaries.
    chat_counts = {
        str(activity_date)[:10]: total
        for activity_date, total in chat_results
    }

    report_counts = {
        str(activity_date)[:10]: total
        for activity_date, total in report_results
    }

    # Include all seven days, even when activity is zero.
    activity = []

    for day_offset in range(7):
        activity_date = start_date + timedelta(days=day_offset)
        date_key = activity_date.isoformat()

        activity.append({
            "date": date_key,
            "chats": chat_counts.get(date_key, 0),
            "reports": report_counts.get(date_key, 0)
        })

    return activity
