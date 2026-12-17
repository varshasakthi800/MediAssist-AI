
from pydantic import BaseModel, EmailStr, Field


# Data required when a new user registers
class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


# Data required when an existing user logs in
class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


# Response returned after successful authentication
class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
