
import pytest
from unittest.mock import MagicMock
from fastapi.testclient import TestClient
from types import SimpleNamespace

from backend.services.auth_service import get_current_user
from backend.database.database import get_db
from backend.routes import document_routes
from backend.main import app


# --------------------------------------------------
# TEST CLIENT
# --------------------------------------------------

@pytest.fixture
def client():
    with TestClient(app) as test_client:
        yield test_client


# --------------------------------------------------
# MOCK DATABASE SESSION
# --------------------------------------------------

@pytest.fixture
def mock_database_session():
    mock_db = MagicMock()

    previous_override = app.dependency_overrides.get(get_db)

    app.dependency_overrides[get_db] = lambda: mock_db

    yield mock_db

    if previous_override is not None:
        app.dependency_overrides[get_db] = previous_override
    else:
        app.dependency_overrides.pop(get_db, None)


# --------------------------------------------------
# SEND DOCUMENT REQUESTS
# --------------------------------------------------

def send_document_request(client, endpoint, headers=None):

    if endpoint == "/upload-pdf":
        return client.post(
            endpoint,
            headers=headers,
            files={
                "file": (
                    "sample.pdf",
                    b"dummy PDF content",
                    "application/pdf"
                )
            }
        )

    if endpoint == "/ask-document":
        return client.post(
            endpoint,
            headers=headers,
            json={
                "question": "Explain the report.",
                "chunks": []
            }
        )

    if endpoint == "/analyze-pdf":
        return client.post(
            endpoint,
            headers=headers,
            data={
                "question": "Explain the report."
            },
            files={
                "file": (
                    "sample.pdf",
                    b"dummy PDF content",
                    "application/pdf"
                )
            }
        )


# --------------------------------------------------
# AUTHENTICATION TESTS
# --------------------------------------------------

@pytest.mark.parametrize(
    "endpoint",
    [
        "/upload-pdf",
        "/ask-document",
        "/analyze-pdf"
    ]
)
def test_document_endpoint_without_token(client, endpoint):

    response = send_document_request(
        client,
        endpoint
    )

    assert response.status_code == 401


@pytest.mark.parametrize(
    "endpoint",
    [
        "/upload-pdf",
        "/ask-document",
        "/analyze-pdf"
    ]
)
def test_document_endpoint_with_invalid_token(client, endpoint):

    response = send_document_request(
        client,
        endpoint,
        headers={
            "Authorization": "Bearer invalid-token"
        }
    )

    assert response.status_code == 401


# --------------------------------------------------
# MOCK AUTHENTICATED USER
# --------------------------------------------------

def create_authenticated_user():
    return SimpleNamespace(
        id=1,
        full_name="Test User",
        email="testuser@example.com",
        is_active=True
    )


# --------------------------------------------------
# AUTHENTICATED PDF UPLOAD TEST
# --------------------------------------------------

def test_upload_pdf_authenticated(client, monkeypatch):

    app.dependency_overrides[get_current_user] = (
        lambda: create_authenticated_user()
    )

    monkeypatch.setattr(
        document_routes,
        "extract_text_from_pdf",
        lambda pdf_bytes: "Sample medical report text."
    )

    try:
        response = client.post(
            "/upload-pdf",
            files={
                "file": (
                    "sample.pdf",
                    b"dummy PDF content",
                    "application/pdf"
                )
            }
        )

        assert response.status_code == 200
        assert response.json()["status"] == "success"
        assert response.json()["extracted_text"] == (
            "Sample medical report text."
        )

    finally:
        app.dependency_overrides.pop(get_current_user, None)


# --------------------------------------------------
# AUTHENTICATED DOCUMENT QUESTION TEST
# --------------------------------------------------

def test_ask_document_authenticated(client, monkeypatch):

    app.dependency_overrides[get_current_user] = (
        lambda: create_authenticated_user()
    )

    monkeypatch.setattr(
        document_routes,
        "answer_from_document",
        lambda question, chunks: {
            "answer": "This is a sample answer.",
            "source": "Sample report page 1.",
            "similarity_score": 0.95
        }
    )

    try:
        response = client.post(
            "/ask-document",
            json={
                "question": "Explain the report.",
                "chunks": ["Sample medical report text."]
            }
        )

        assert response.status_code == 200
        assert response.json()["status"] == "success"
        assert response.json()["answer"] == (
            "This is a sample answer."
        )

    finally:
        app.dependency_overrides.pop(get_current_user, None)


# --------------------------------------------------
# AUTHENTICATED PDF ANALYSIS TEST
# --------------------------------------------------

def test_analyze_pdf_authenticated(
    client,
    monkeypatch,
    mock_database_session
):

    app.dependency_overrides[get_current_user] = (
        lambda: create_authenticated_user()
    )

    monkeypatch.setattr(
        document_routes,
        "extract_pages_from_pdf",
        lambda pdf_bytes: [
            {
                "page_number": 1,
                "text": "Sample report"
            }
        ]
    )

    monkeypatch.setattr(
        document_routes,
        "chunk_pages",
        lambda pages: ["Sample report chunk"]
    )

    monkeypatch.setattr(
        document_routes,
        "answer_from_document_top3",
        lambda question, chunks, language: {
            "answer": "Your report contains sample information.",
            "sources": [
                {
                    "text": "Sample report",
                    "page_number": 1
                }
            ],
            "source_pages": [1]
        }
    )

    try:
        response = client.post(
            "/analyze-pdf",
            data={
                "question": "Explain the report."
            },
            files={
                "file": (
                    "sample.pdf",
                    b"dummy PDF content",
                    "application/pdf"
                )
            }
        )

        assert response.status_code == 200
        assert response.json()["status"] == "success"
        assert response.json()["source_page"] == 1
        assert response.json()["source_pages"] == [1]

        # Verify that report activity was saved.
        mock_database_session.add.assert_called_once()
        mock_database_session.commit.assert_called_once()
        mock_database_session.refresh.assert_called_once()

    finally:
        app.dependency_overrides.pop(get_current_user, None)
