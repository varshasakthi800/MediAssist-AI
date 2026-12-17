
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session
import jwt

from backend.database.database import get_db
from backend.database.crud import get_user_by_id
from backend.services.token_service import decode_access_token


# Extract the JWT token from the Authorization header
oauth2_scheme = OAuth2PasswordBearer(
    tokenUrl="/auth/login"
)


# Identify the currently authenticated user
def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db)
):
    # Standard authentication error
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials.",
        headers={"WWW-Authenticate": "Bearer"}
    )

    try:
        # Decode and validate the JWT token
        payload = decode_access_token(token)

        # Extract the user ID from the token
        user_id = payload.get("sub")

        if user_id is None:
            raise credentials_exception

        # Convert the user ID into an integer
        user_id = int(user_id)

    except (jwt.InvalidTokenError, ValueError, TypeError):
        raise credentials_exception

    # Retrieve the user from the database
    user = get_user_by_id(
        db,
        user_id
    )

    # Reject tokens belonging to nonexistent users
    if user is None:
        raise credentials_exception

    # Reject inactive accounts
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account is inactive."
        )

    return user
