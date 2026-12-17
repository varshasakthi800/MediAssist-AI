
from types import SimpleNamespace
from unittest.mock import Mock

import jwt
import pytest
from fastapi import HTTPException

from backend.services import auth_service


# Create a sample active user
def create_test_user(is_active=True):
    return SimpleNamespace(
        id=1,
        full_name="Test User",
        email="testuser@example.com",
        is_active=is_active
    )


# Test successful authentication
def test_get_current_user_success(monkeypatch):
    user = create_test_user()

    monkeypatch.setattr(
        auth_service,
        "decode_access_token",
        Mock(return_value={"sub": "1"})
    )

    monkeypatch.setattr(
        auth_service,
        "get_user_by_id",
        Mock(return_value=user)
    )

    result = auth_service.get_current_user(
        token="valid-token",
        db=Mock()
    )

    assert result == user


# Test token without user ID
def test_get_current_user_missing_sub(monkeypatch):
    monkeypatch.setattr(
        auth_service,
        "decode_access_token",
        Mock(return_value={})
    )

    with pytest.raises(HTTPException) as exc_info:
        auth_service.get_current_user(
            token="valid-token",
            db=Mock()
        )

    assert exc_info.value.status_code == 401


# Test invalid JWT token
def test_get_current_user_invalid_token(monkeypatch):
    monkeypatch.setattr(
        auth_service,
        "decode_access_token",
        Mock(side_effect=jwt.InvalidTokenError())
    )

    with pytest.raises(HTTPException) as exc_info:
        auth_service.get_current_user(
            token="invalid-token",
            db=Mock()
        )

    assert exc_info.value.status_code == 401


# Test invalid user ID format
def test_get_current_user_invalid_user_id(monkeypatch):
    monkeypatch.setattr(
        auth_service,
        "decode_access_token",
        Mock(return_value={"sub": "invalid"})
    )

    with pytest.raises(HTTPException) as exc_info:
        auth_service.get_current_user(
            token="valid-token",
            db=Mock()
        )

    assert exc_info.value.status_code == 401


# Test user not found in database
def test_get_current_user_not_found(monkeypatch):
    monkeypatch.setattr(
        auth_service,
        "decode_access_token",
        Mock(return_value={"sub": "1"})
    )

    monkeypatch.setattr(
        auth_service,
        "get_user_by_id",
        Mock(return_value=None)
    )

    with pytest.raises(HTTPException) as exc_info:
        auth_service.get_current_user(
            token="valid-token",
            db=Mock()
        )

    assert exc_info.value.status_code == 401


# Test inactive user
def test_get_current_user_inactive(monkeypatch):
    user = create_test_user(is_active=False)

    monkeypatch.setattr(
        auth_service,
        "decode_access_token",
        Mock(return_value={"sub": "1"})
    )

    monkeypatch.setattr(
        auth_service,
        "get_user_by_id",
        Mock(return_value=user)
    )

    with pytest.raises(HTTPException) as exc_info:
        auth_service.get_current_user(
            token="valid-token",
            db=Mock()
        )

    assert exc_info.value.status_code == 403
