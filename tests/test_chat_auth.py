
from datetime import datetime, timezone
from types import SimpleNamespace
from unittest.mock import Mock

import pytest
from fastapi.testclient import TestClient

from backend.main import app
from backend.database.database import get_db
from backend.services.auth_service import get_current_user
from backend.routes import chat_routes


@pytest.fixture
def client():
    app.dependency_overrides[get_db] = lambda: None

    with TestClient(app) as test_client:
        yield test_client

    app.dependency_overrides.clear()


def authenticate_test_user():
    test_user = SimpleNamespace(
        id=1,
        full_name="Test User",
        email="testuser@example.com",
        is_active=True
    )

    app.dependency_overrides[get_current_user] = (
        lambda: test_user
    )

    return test_user


# -------------------- CHAT AUTHENTICATION TESTS --------------------


# Test request without authentication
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
        headers={"Authorization": "Bearer invalid-token"},
        json={"message": "What is a healthy diet?"}
    )

    assert response.status_code == 401


# Test creating a new conversation and saving messages
def test_chat_with_valid_token(client, monkeypatch):
    authenticate_test_user()

    mock_ai = Mock(
        return_value="A healthy diet includes balanced nutrition."
    )

    mock_create_conversation = Mock(
        return_value=SimpleNamespace(id=101)
    )

    mock_create_message = Mock()

    monkeypatch.setattr(
        chat_routes,
        "generate_response",
        mock_ai
    )

    monkeypatch.setattr(
        chat_routes,
        "create_conversation",
        mock_create_conversation
    )

    monkeypatch.setattr(
        chat_routes,
        "create_message",
        mock_create_message
    )

    response = client.post(
        "/chat",
        headers={"Authorization": "Bearer valid-test-token"},
        json={"message": "What is a healthy diet?"}
    )

    assert response.status_code == 200

    data = response.json()

    assert data["status"] == "success"
    assert data["response"] == (
        "A healthy diet includes balanced nutrition."
    )
    assert data["conversation_id"] == 101

    mock_ai.assert_called_once_with(
        "What is a healthy diet?",
        "English"
    )

    mock_create_conversation.assert_called_once()

    assert mock_create_message.call_count == 2


# Test continuing an existing conversation
def test_chat_continues_existing_conversation(client, monkeypatch):
    authenticate_test_user()

    mock_ai = Mock(return_value="Drink enough water.")

    mock_get_conversation = Mock(
        return_value=SimpleNamespace(id=101)
    )

    mock_create_conversation = Mock()
    mock_create_message = Mock()

    monkeypatch.setattr(
        chat_routes,
        "generate_response",
        mock_ai
    )

    monkeypatch.setattr(
        chat_routes,
        "get_conversation_by_id",
        mock_get_conversation
    )

    monkeypatch.setattr(
        chat_routes,
        "create_conversation",
        mock_create_conversation
    )

    monkeypatch.setattr(
        chat_routes,
        "create_message",
        mock_create_message
    )

    response = client.post(
        "/chat",
        headers={"Authorization": "Bearer valid-test-token"},
        json={
            "message": "How much water should I drink?",
            "language": "English",
            "conversation_id": 101
        }
    )

    assert response.status_code == 200
    assert response.json()["conversation_id"] == 101

    mock_get_conversation.assert_called_once()
    mock_create_conversation.assert_not_called()
    assert mock_create_message.call_count == 2


# Test that users cannot access another user's conversation
def test_chat_with_invalid_conversation(client, monkeypatch):
    authenticate_test_user()

    mock_get_conversation = Mock(return_value=None)
    mock_ai = Mock()

    monkeypatch.setattr(
        chat_routes,
        "get_conversation_by_id",
        mock_get_conversation
    )

    monkeypatch.setattr(
        chat_routes,
        "generate_response",
        mock_ai
    )

    response = client.post(
        "/chat",
        headers={"Authorization": "Bearer valid-test-token"},
        json={
            "message": "Continue my conversation",
            "conversation_id": 999
        }
    )

    assert response.status_code == 404
    assert response.json()["detail"] == "Conversation not found."

    mock_ai.assert_not_called()


# -------------------- CONVERSATION HISTORY TESTS --------------------


# Test retrieving conversations without authentication
def test_get_conversations_without_token(client):
    response = client.get("/conversations")

    assert response.status_code == 401


# Test retrieving the logged-in user's conversations
def test_get_user_conversations(client, monkeypatch):
    authenticate_test_user()

    current_time = datetime.now(timezone.utc)

    mock_conversations = [
        SimpleNamespace(
            id=101,
            title="What is haemoglobin?",
            created_at=current_time,
            updated_at=current_time,
            messages=[
                SimpleNamespace(id=1),
                SimpleNamespace(id=2)
            ]
        ),
        SimpleNamespace(
            id=102,
            title="What is glucose?",
            created_at=current_time,
            updated_at=current_time,
            messages=[
                SimpleNamespace(id=3),
                SimpleNamespace(id=4),
                SimpleNamespace(id=5)
            ]
        )
    ]

    mock_get_user_conversations = Mock(
        return_value=mock_conversations
    )

    monkeypatch.setattr(
        chat_routes,
        "get_user_conversations",
        mock_get_user_conversations
    )

    response = client.get(
        "/conversations",
        headers={"Authorization": "Bearer valid-test-token"}
    )

    assert response.status_code == 200

    data = response.json()

    assert len(data) == 2

    assert data[0]["id"] == 101
    assert data[0]["title"] == "What is haemoglobin?"
    assert data[0]["message_count"] == 2

    assert data[1]["id"] == 102
    assert data[1]["title"] == "What is glucose?"
    assert data[1]["message_count"] == 3

    mock_get_user_conversations.assert_called_once_with(
        None,
        1
    )


# Test retrieving messages without authentication
def test_get_conversation_messages_without_token(client):
    response = client.get(
        "/conversations/101/messages"
    )

    assert response.status_code == 401


# Test retrieving messages from an existing conversation
def test_get_conversation_messages(client, monkeypatch):
    authenticate_test_user()

    current_time = datetime.now(timezone.utc)

    mock_conversation = SimpleNamespace(id=101)

    mock_messages = [
        SimpleNamespace(
            id=1,
            role="user",
            content="What is haemoglobin?",
            created_at=current_time
        ),
        SimpleNamespace(
            id=2,
            role="assistant",
            content="Haemoglobin carries oxygen in the blood.",
            created_at=current_time
        )
    ]

    mock_get_conversation = Mock(
        return_value=mock_conversation
    )

    mock_get_messages = Mock(
        return_value=mock_messages
    )

    monkeypatch.setattr(
        chat_routes,
        "get_conversation_by_id",
        mock_get_conversation
    )

    monkeypatch.setattr(
        chat_routes,
        "get_conversation_messages",
        mock_get_messages
    )

    response = client.get(
        "/conversations/101/messages",
        headers={"Authorization": "Bearer valid-test-token"}
    )

    assert response.status_code == 200

    data = response.json()

    assert len(data) == 2

    assert data[0]["id"] == 1
    assert data[0]["role"] == "user"
    assert data[0]["content"] == "What is haemoglobin?"

    assert data[1]["id"] == 2
    assert data[1]["role"] == "assistant"
    assert data[1]["content"] == (
        "Haemoglobin carries oxygen in the blood."
    )

    mock_get_conversation.assert_called_once_with(
        None,
        101,
        1
    )

    mock_get_messages.assert_called_once_with(
        None,
        101
    )


# Test that users cannot retrieve another user's conversation messages
def test_get_messages_from_another_users_conversation(
    client,
    monkeypatch
):
    authenticate_test_user()

    mock_get_conversation = Mock(return_value=None)
    mock_get_messages = Mock()

    monkeypatch.setattr(
        chat_routes,
        "get_conversation_by_id",
        mock_get_conversation
    )

    monkeypatch.setattr(
        chat_routes,
        "get_conversation_messages",
        mock_get_messages
    )

    response = client.get(
        "/conversations/999/messages",
        headers={"Authorization": "Bearer valid-test-token"}
    )

    assert response.status_code == 404

    assert response.json()["detail"] == (
        "Conversation not found."
    )

    mock_get_messages.assert_not_called()
