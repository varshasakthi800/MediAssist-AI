
from datetime import datetime, timezone

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.database.database import Base


class Message(Base):
    # PostgreSQL table name
    __tablename__ = "messages"

    # Ensure only valid sender roles are stored
    __table_args__ = (
        CheckConstraint(
            "role IN ('user', 'assistant')",
            name="check_message_role"
        ),
    )

    # Unique message ID
    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True
    )

    # Conversation to which this message belongs
    conversation_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("conversations.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )

    # Who sent the message
    role: Mapped[str] = mapped_column(
        String(20),
        nullable=False
    )

    # Actual message content
    content: Mapped[str] = mapped_column(
        Text,
        nullable=False
    )

    # Message creation timestamp
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False
    )

    # Link back to the conversation
    conversation = relationship(
        "Conversation",
        back_populates="messages"
    )
