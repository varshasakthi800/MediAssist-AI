
from types import SimpleNamespace
from unittest.mock import Mock

import pytest
from fastapi.testclient import TestClient

from backend.main import app
from backend.database.database import get_db
from backend.routes import auth_routes


# Provide a test database dependency
@pytest.fixture
def client():
    app.dependency_overrides[get_db] = lambda: None

    with TestClient(app) as test_client:
        yield test_client

    app.dependency_overrides.clear()


# Create a sample user for testing
def create_test_user(
    user_id=1,
    email="testuser@example.com",
    is_active=True
):
    return SimpleNamespace(
        id=user_id,
        full_name="Test User",
        email=email,
        hashed_password="hashed_password",
        is_active=is_active
    )


# Test successful registration
def test_register_user_success(client, monkeypatch):
    monkeypatch.setattr(
        auth_routes,
        "get_user_by_email",
        Mock(return_value=None)
    )

    monkeypatch.setattr(
        auth_routes,
        "hash_password",
        Mock(return_value="hashed_password")
    )

    monkeypatch.setattr(
        auth_routes,
        "create_user",
        Mock(return_value=create_test_user())
    )

    response = client.post(
        "/auth/register",
        json={
            "full_name": "Test User",
            "email": "testuser@example.com",
            "password": "TestPassword123!"
        }
    )

    assert response.status_code == 201
    assert response.json()["message"] == "User registered successfully."
    assert response.json()["user"]["email"] == "testuser@example.com"


# Test registration with an existing email
def test_register_duplicate_email(client, monkeypatch):
    monkeypatch.setattr(
        auth_routes,
        "get_user_by_email",
        Mock(return_value=create_test_user())
    )

    response = client.post(
        "/auth/register",
        json={
            "full_name": "Test User",
            "email": "testuser@example.com",
            "password": "TestPassword123!"
        }
    )

    assert response.status_code == 409
    assert response.json()["detail"] == "Email is already registered."


# Test successful login
def test_login_success(client, monkeypatch):
    monkeypatch.setattr(
        auth_routes,
        "get_user_by_email",
        Mock(return_value=create_test_user())
    )

    monkeypatch.setattr(
        auth_routes,
        "verify_password",
        Mock(return_value=True)
    )

    monkeypatch.setattr(
        auth_routes,
        "create_access_token",
        Mock(return_value="test.jwt.token")
    )

    response = client.post(
        "/auth/login",
        json={
            "email": "testuser@example.com",
            "password": "TestPassword123!"
        }
    )

    assert response.status_code == 200
    assert response.json()["access_token"] == "test.jwt.token"
    assert response.json()["token_type"] == "bearer"


# Test login with an unknown email
def test_login_unknown_user(client, monkeypatch):
    monkeypatch.setattr(
        auth_routes,
        "get_user_by_email",
        Mock(return_value=None)
    )

    response = client.post(
        "/auth/login",
        json={
            "email": "unknownuser@example.com",
            "password": "TestPassword123!"
        }
    )

    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid email or password."


# Test login with an incorrect password
def test_login_wrong_password(client, monkeypatch):
    monkeypatch.setattr(
        auth_routes,
        "get_user_by_email",
        Mock(return_value=create_test_user())
    )

    monkeypatch.setattr(
        auth_routes,
        "verify_password",
        Mock(return_value=False)
    )

    response = client.post(
        "/auth/login",
        json={
            "email": "testuser@example.com",
            "password": "WrongPassword123!"
        }
    )

    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid email or password."


# Test login with an inactive account
def test_login_inactive_user(client, monkeypatch):
    monkeypatch.setattr(
        auth_routes,
        "get_user_by_email",
        Mock(return_value=create_test_user(is_active=False))
    )

    monkeypatch.setattr(
        auth_routes,
        "verify_password",
        Mock(return_value=True)
    )

    response = client.post(
        "/auth/login",
        json={
            "email": "testuser@example.com",
            "password": "TestPassword123!"
        }
    )

    assert response.status_code == 403
    assert response.json()["detail"] == "This account is inactive."
