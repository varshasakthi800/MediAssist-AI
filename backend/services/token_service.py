
import os
from datetime import datetime, timedelta, timezone

import jwt
from dotenv import load_dotenv


# Load environment variables from the .env file
load_dotenv()

# Read JWT configuration
SECRET_KEY = os.getenv("SECRET_KEY")
ALGORITHM = os.getenv("ALGORITHM", "HS256")
ACCESS_TOKEN_EXPIRE_MINUTES = int(
    os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "30")
)


# Generate a JWT access token
def create_access_token(
    data: dict,
    expires_delta: timedelta | None = None
) -> str:

    # Ensure the secret key is configured
    if not SECRET_KEY:
        raise RuntimeError("JWT SECRET_KEY is not configured.")

    # Copy the user information
    to_encode = data.copy()

    # Calculate token expiration time
    expire = datetime.now(timezone.utc) + (
        expires_delta
        if expires_delta
        else timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    )

    # Add expiration information
    to_encode.update({"exp": expire})

    # Generate and return the signed token
    encoded_jwt = jwt.encode(
        to_encode,
        SECRET_KEY,
        algorithm=ALGORITHM
    )

    return encoded_jwt


# Validate and decode a JWT access token
def decode_access_token(token: str) -> dict:

    # Ensure the secret key is configured
    if not SECRET_KEY:
        raise RuntimeError("JWT SECRET_KEY is not configured.")

    # Verify the token signature and expiration
    payload = jwt.decode(
        token,
        SECRET_KEY,
        algorithms=[ALGORITHM]
    )

    return payload
