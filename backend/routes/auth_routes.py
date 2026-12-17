
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from backend.database.database import get_db
from backend.database.crud import create_user, get_user_by_email
from backend.models.auth_models import (
    RegisterRequest,
    LoginRequest,
    TokenResponse,
)
from backend.services.security_service import (
    hash_password,
    verify_password,
)
from backend.services.token_service import create_access_token


# Create authentication router
router = APIRouter(
    prefix="/auth",
    tags=["Authentication"]
)


# User registration endpoint
@router.post("/register", status_code=status.HTTP_201_CREATED)
def register_user(
    user_data: RegisterRequest,
    db: Session = Depends(get_db)
):
    # Check whether the email already exists
    existing_user = get_user_by_email(
        db,
        user_data.email
    )

    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email is already registered."
        )

    # Hash the password before storing it
    hashed_password = hash_password(user_data.password)

    # Save the new user in PostgreSQL
    new_user = create_user(
        db=db,
        full_name=user_data.full_name,
        email=user_data.email,
        hashed_password=hashed_password
    )

    # Return safe user information
    return {
        "message": "User registered successfully.",
        "user": {
            "id": new_user.id,
            "full_name": new_user.full_name,
            "email": new_user.email
        }
    }


# User login endpoint
@router.post("/login", response_model=TokenResponse)
def login_user(
    user_data: LoginRequest,
    db: Session = Depends(get_db)
):
    # Find the user by email
    user = get_user_by_email(
        db,
        user_data.email
    )

    # Reject unknown users or incorrect passwords
    if not user or not verify_password(
        user_data.password,
        user.hashed_password
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
            headers={"WWW-Authenticate": "Bearer"}
        )

    # Reject inactive accounts
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account is inactive."
        )

    # Create JWT token containing the user's ID
    access_token = create_access_token(
        data={"sub": str(user.id)}
    )

    # Return the access token
    return TokenResponse(
        access_token=access_token,
        token_type="bearer"
    )
