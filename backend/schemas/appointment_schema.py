
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class AppointmentCreate(BaseModel):
    doctor_name: str | None = Field(default=None, max_length=150)
    hospital_name: str = Field(min_length=1, max_length=200)
    speciality: str | None = Field(default=None, max_length=100)

    appointment_date: datetime

    address: str | None = None
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)

    notes: str | None = None

    booking_type: Literal["manual", "demo", "external"] = "manual"

    reminder_minutes: int = Field(default=30, ge=0, le=10080)


class AppointmentResponse(BaseModel):
    id: int
    user_id: int
    doctor_name: str | None
    hospital_name: str
    speciality: str | None
    appointment_date: datetime
    address: str | None
    latitude: float | None
    longitude: float | None
    notes: str | None
    booking_type: str
    status: str
    reminder_minutes: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class AppointmentUpdate(BaseModel):
    doctor_name: str | None = Field(default=None, max_length=150)
    hospital_name: str | None = Field(default=None, min_length=1, max_length=200)
    speciality: str | None = Field(default=None, max_length=100)
    appointment_date: datetime | None = None
    address: str | None = None
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)
    notes: str | None = None
    reminder_minutes: int | None = Field(default=None, ge=0, le=10080)
    status: Literal["booked", "cancelled", "completed"] | None = None
