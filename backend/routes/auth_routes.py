
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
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


# Shared login validation
def authenticate_user(email: str, password: str, db: Session):
    user = get_user_by_email(db, email)

    if not user or not verify_password(
        password,
        user.hashed_password
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
            headers={"WWW-Authenticate": "Bearer"}
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account is inactive."
        )

    return user


# Create JWT token
def generate_token(user_id: int):
    access_token = create_access_token(
        data={"sub": str(user_id)}
    )

    return TokenResponse(
        access_token=access_token,
        token_type="bearer"
    )


# User registration endpoint
@router.post("/register", status_code=status.HTTP_201_CREATED)
def register_user(
    user_data: RegisterRequest,
    db: Session = Depends(get_db)
):
    existing_user = get_user_by_email(
        db,
        user_data.email
    )

    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email is already registered."
        )

    hashed_password = hash_password(user_data.password)

    new_user = create_user(
        db=db,
        full_name=user_data.full_name,
        email=user_data.email,
        hashed_password=hashed_password
    )

    return {
        "message": "User registered successfully.",
        "user": {
            "id": new_user.id,
            "full_name": new_user.full_name,
            "email": new_user.email
        }
    }


# Frontend login endpoint (JSON)
@router.post("/login", response_model=TokenResponse)
def login_user(
    user_data: LoginRequest,
    db: Session = Depends(get_db)
):
    user = authenticate_user(
        user_data.email,
        user_data.password,
        db
    )

    return generate_token(user.id)


# Swagger OAuth2 login endpoint (Form Data)
@router.post("/token", response_model=TokenResponse)
def swagger_login(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db)
):
    # Swagger's username field contains the user's email.
    user = authenticate_user(
        form_data.username,
        form_data.password,
        db
    )

    return generate_token(user.id)
