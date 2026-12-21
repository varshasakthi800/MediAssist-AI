
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from backend.database.database import get_db
from backend.models.appointment import Appointment
from backend.schemas.appointment_schema import (
    AppointmentCreate,
    AppointmentResponse,
    AppointmentUpdate,
)
from backend.services.auth_service import get_current_user


router = APIRouter(
    prefix="/appointments",
    tags=["Appointments"]
)


# -------------------- CREATE APPOINTMENT --------------------

@router.post(
    "",
    response_model=AppointmentResponse,
    status_code=status.HTTP_201_CREATED
)
def create_appointment(
    request: AppointmentCreate,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db)
):
    try:
        appointment = Appointment(
            user_id=current_user.id,
            doctor_name=request.doctor_name,
            hospital_name=request.hospital_name,
            speciality=request.speciality,
            appointment_date=request.appointment_date,
            address=request.address,
            latitude=request.latitude,
            longitude=request.longitude,
            notes=request.notes,
            booking_type=request.booking_type,
            reminder_minutes=request.reminder_minutes,
            status="booked"
        )

        db.add(appointment)
        db.commit()
        db.refresh(appointment)

        return appointment

    except Exception as e:
        db.rollback()
        print("Appointment Creation Error:", repr(e))

        raise HTTPException(
            status_code=500,
            detail="Unable to create appointment."
        )


# -------------------- GET USER APPOINTMENTS --------------------

@router.get(
    "",
    response_model=list[AppointmentResponse]
)
def get_appointments(
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db)
):
    try:
        return (
            db.query(Appointment)
            .filter(Appointment.user_id == current_user.id)
            .order_by(Appointment.appointment_date.asc())
            .all()
        )

    except Exception as e:
        print("Appointment Retrieval Error:", repr(e))

        raise HTTPException(
            status_code=500,
            detail="Unable to retrieve appointments."
        )


# -------------------- UPDATE APPOINTMENT --------------------

@router.put(
    "/{appointment_id}",
    response_model=AppointmentResponse
)
def update_appointment(
    appointment_id: int,
    request: AppointmentUpdate,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db)
):
    appointment = (
        db.query(Appointment)
        .filter(
            Appointment.id == appointment_id,
            Appointment.user_id == current_user.id
        )
        .first()
    )

    if appointment is None:
        raise HTTPException(
            status_code=404,
            detail="Appointment not found."
        )

    try:
        update_data = request.model_dump(exclude_unset=True)

        for field, value in update_data.items():
            setattr(appointment, field, value)

        db.commit()
        db.refresh(appointment)

        return appointment

    except Exception as e:
        db.rollback()
        print("Appointment Update Error:", repr(e))

        raise HTTPException(
            status_code=500,
            detail="Unable to update appointment."
        )


# -------------------- DELETE APPOINTMENT --------------------

@router.delete("/{appointment_id}")
def delete_appointment(
    appointment_id: int,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db)
):
    appointment = (
        db.query(Appointment)
        .filter(
            Appointment.id == appointment_id,
            Appointment.user_id == current_user.id
        )
        .first()
    )

    if appointment is None:
        raise HTTPException(
            status_code=404,
            detail="Appointment not found."
        )

    try:
        db.delete(appointment)
        db.commit()

        return {
            "message": "Appointment deleted successfully.",
            "appointment_id": appointment_id
        }

    except Exception as e:
        db.rollback()
        print("Appointment Deletion Error:", repr(e))

        raise HTTPException(
            status_code=500,
            detail="Unable to delete appointment."
        )
