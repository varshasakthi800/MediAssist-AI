
from datetime import datetime, timezone

from sqlalchemy import (
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.database.database import Base


class Appointment(Base):
    __tablename__ = "appointments"

    # Unique appointment ID
    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True
    )

    # User who created the appointment
    user_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )

    # Doctor and healthcare facility details
    doctor_name: Mapped[str | None] = mapped_column(
        String(150),
        nullable=True
    )

    hospital_name: Mapped[str] = mapped_column(
        String(200),
        nullable=False
    )

    speciality: Mapped[str | None] = mapped_column(
        String(100),
        nullable=True
    )

    # Appointment date and time
    appointment_date: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        index=True
    )

    # Location information
    address: Mapped[str | None] = mapped_column(
        Text,
        nullable=True
    )

    latitude: Mapped[float | None] = mapped_column(
        Float,
        nullable=True
    )

    longitude: Mapped[float | None] = mapped_column(
        Float,
        nullable=True
    )

    # Additional user notes
    notes: Mapped[str | None] = mapped_column(
        Text,
        nullable=True
    )

    # manual, demo, or external
    booking_type: Mapped[str] = mapped_column(
        String(20),
        default="manual",
        nullable=False
    )

    # booked, cancelled, or completed
    status: Mapped[str] = mapped_column(
        String(20),
        default="booked",
        nullable=False
    )

    # Reminder preference in minutes before appointment
    reminder_minutes: Mapped[int] = mapped_column(
        Integer,
        default=30,
        nullable=False
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False
    )

    # Relationship to the user
    user = relationship(
        "User",
        back_populates="appointments"
    )
