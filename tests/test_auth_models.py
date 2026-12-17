
import pytest
from pydantic import ValidationError

from backend.models.auth_models import (
    RegisterRequest,
    LoginRequest,
    TokenResponse
)


# Test valid registration details
def test_register_request_success():
    user = RegisterRequest(
        full_name="Test User",
        email="test@example.com",
        password="TestPassword123!"
    )

    assert user.full_name == "Test User"
    assert user.email == "test@example.com"


# Test invalid email during registration
def test_register_request_invalid_email():
    with pytest.raises(ValidationError):
        RegisterRequest(
            full_name="Test User",
            email="invalid-email",
            password="TestPassword123!"
        )


# Test password shorter than 8 characters
def test_register_request_short_password():
    with pytest.raises(ValidationError):
        RegisterRequest(
            full_name="Test User",
            email="test@example.com",
            password="short"
        )


# Test valid login details
def test_login_request_success():
    user = LoginRequest(
        email="test@example.com",
        password="TestPassword123!"
    )

    assert user.email == "test@example.com"


# Test token response
def test_token_response_success():
    token = TokenResponse(
        access_token="sample-token"
    )

    assert token.access_token == "sample-token"
    assert token.token_type == "bearer"
