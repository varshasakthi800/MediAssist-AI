
from datetime import timedelta

import jwt
import pytest

from backend.services.token_service import (
    create_access_token,
    decode_access_token,
)


# Test successful token generation
def test_create_access_token():
    token = create_access_token({"sub": "1"})

    assert isinstance(token, str)
    assert len(token) > 0


# Test successful token decoding
def test_decode_access_token():
    token = create_access_token({"sub": "1"})

    payload = decode_access_token(token)

    assert payload["sub"] == "1"
    assert "exp" in payload


# Test token expiration
def test_expired_token():
    token = create_access_token(
        {"sub": "1"},
        expires_delta=timedelta(seconds=-1)
    )

    with pytest.raises(jwt.ExpiredSignatureError):
        decode_access_token(token)


# Test invalid token rejection
def test_invalid_token():
    with pytest.raises(jwt.InvalidTokenError):
        decode_access_token("this-is-not-a-valid-token")


# Test missing secret key
def test_missing_secret_key(monkeypatch):
    from backend.services import token_service

    monkeypatch.setattr(
        token_service,
        "SECRET_KEY",
        None
    )

    with pytest.raises(RuntimeError):
        create_access_token({"sub": "1"})

    with pytest.raises(RuntimeError):
        decode_access_token("some-token")
