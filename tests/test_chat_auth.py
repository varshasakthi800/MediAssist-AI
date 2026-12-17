
from types import SimpleNamespace
from unittest.mock import Mock

import pytest
from fastapi.testclient import TestClient

from backend.main import app
from backend.database.database import get_db
from backend.services.auth_service import get_current_user
from backend.routes import chat_routes


# Set up the test client
@pytest.fixture
def client():
    app.dependency_overrides[get_db] = lambda: None

    with TestClient(app) as test_client:
        yield test_client

    app.dependency_overrides.clear()


# Test request without an authentication token
def test_chat_without_token(client):
    response = client.post(
        "/chat",
        json={"message": "What is a healthy diet?"}
    )

    assert response.status_code == 401


# Test request with an invalid authentication token
def test_chat_with_invalid_token(client):
    response = client.post(
        "/chat",
        headers={
            "Authorization": "Bearer invalid-token"
        },
        json={"message": "What is a healthy diet?"}
    )

    assert response.status_code == 401


# Test chat request with valid authentication
def test_chat_with_valid_token(client, monkeypatch):
    # Create a sample authenticated user
    test_user = SimpleNamespace(
        id=1,
        full_name="Test User",
        email="testuser@example.com",
        is_active=True
    )

    # Mock the authenticated user dependency
    app.dependency_overrides[get_current_user] = (
        lambda: test_user
    )

    # Mock the AI service
    mock_ai = Mock(
        return_value="A healthy diet includes balanced nutrition."
    )

    monkeypatch.setattr(
        chat_routes,
        "generate_response",
        mock_ai
    )

    response = client.post(
        "/chat",
        headers={
            "Authorization": "Bearer valid-test-token"
        },
        json={"message": "What is a healthy diet?"}
    )

    assert response.status_code == 200
    assert response.json()["status"] == "success"
    assert response.json()["response"] == (
        "A healthy diet includes balanced nutrition."
    )

    mock_ai.assert_called_once_with(
        "What is a healthy diet?"
    )
