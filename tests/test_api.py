
from unittest.mock import patch, MagicMock
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

from backend.main import app
from backend.database.database import get_db
from backend.services.auth_service import get_current_user


# --------------------------------------------------
# TEST DATABASE SESSION
# --------------------------------------------------

@pytest.fixture(autouse=True)
def mock_database_session():
    mock_db = MagicMock()

    app.dependency_overrides[get_db] = lambda: mock_db

    yield mock_db

    app.dependency_overrides.pop(get_db, None)


# --------------------------------------------------
# MOCK AUTHENTICATED USER
# --------------------------------------------------

@pytest.fixture(autouse=True)
def mock_authenticated_user():
    user = SimpleNamespace(
        id=1,
        full_name="Test User",
        email="testuser@example.com",
        is_active=True
    )

    previous_override = app.dependency_overrides.get(
        get_current_user
    )

    app.dependency_overrides[get_current_user] = lambda: user

    yield user

    if previous_override is not None:
        app.dependency_overrides[get_current_user] = previous_override
    else:
        app.dependency_overrides.pop(get_current_user, None)


# --------------------------------------------------
# TEST CLIENT
# --------------------------------------------------

client = TestClient(app)


# --------------------------------------------------
# HOME ENDPOINT TEST
# --------------------------------------------------

def test_home_endpoint():
    response = client.get("/")

    assert response.status_code == 200
    assert response.json() == {
        "message": "Welcome to MediAssist AI!",
        "status": "Running successfully"
    }


# --------------------------------------------------
# HEALTH ENDPOINT TEST
# --------------------------------------------------

def test_health_endpoint():
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {
        "status": "healthy",
        "application": "MediAssist AI"
    }


# --------------------------------------------------
# CHAT ENDPOINT TESTS
# --------------------------------------------------

@patch("backend.routes.chat_routes.create_message")
@patch(
    "backend.routes.chat_routes.create_conversation",
    return_value=SimpleNamespace(id=101)
)
@patch("backend.routes.chat_routes.generate_response")
def test_chat_success(
    mock_generate_response,
    mock_create_conversation,
    mock_create_message
):
    mock_generate_response.return_value = (
        "Hello! How can I help you?"
    )

    response = client.post(
        "/chat",
        json={"message": "Hello"}
    )

    assert response.status_code == 200
    assert response.json() == {
        "response": "Hello! How can I help you?",
        "status": "success",
        "conversation_id": 101
    }

    mock_generate_response.assert_called_once_with(
        "Hello",
        "English"
    )

    mock_create_conversation.assert_called_once()
    assert mock_create_message.call_count == 2


@patch(
    "backend.routes.chat_routes.create_conversation",
    return_value=SimpleNamespace(id=101)
)
@patch("backend.routes.chat_routes.generate_response")
def test_chat_failure(
    mock_generate_response,
    mock_create_conversation
):
    mock_generate_response.side_effect = Exception(
        "AI service unavailable"
    )

    response = client.post(
        "/chat",
        json={"message": "Hello"}
    )

    assert response.status_code == 502
    assert response.json()["detail"] == (
        "Unable to generate or save the chat response."
    )


def test_chat_empty_message():
    response = client.post(
        "/chat",
        json={"message": ""}
    )

    assert response.status_code == 422


def test_chat_message_too_long():
    response = client.post(
        "/chat",
        json={"message": "a" * 501}
    )

    assert response.status_code == 422


# --------------------------------------------------
# UPLOAD PDF ENDPOINT TESTS
# --------------------------------------------------

@patch("backend.routes.document_routes.extract_text_from_pdf")
def test_upload_pdf_success(mock_extract):
    mock_extract.return_value = "Sample medical report text"

    response = client.post(
        "/upload-pdf",
        files={
            "file": (
                "sample.pdf",
                b"fake pdf content",
                "application/pdf"
            )
        }
    )

    assert response.status_code == 200
    assert response.json() == {
        "filename": "sample.pdf",
        "extracted_text": "Sample medical report text",
        "status": "success"
    }


def test_upload_pdf_invalid_extension():
    response = client.post(
        "/upload-pdf",
        files={
            "file": (
                "sample.txt",
                b"sample text",
                "text/plain"
            )
        }
    )

    assert response.status_code == 400
    assert response.json()["detail"] == (
        "Please upload a PDF file."
    )


def test_upload_pdf_too_large():
    large_file = b"a" * (10 * 1024 * 1024 + 1)

    response = client.post(
        "/upload-pdf",
        files={
            "file": (
                "large.pdf",
                large_file,
                "application/pdf"
            )
        }
    )

    assert response.status_code == 413


@patch("backend.routes.document_routes.extract_text_from_pdf")
def test_upload_pdf_extraction_failure(mock_extract):
    mock_extract.side_effect = Exception("Invalid PDF")

    response = client.post(
        "/upload-pdf",
        files={
            "file": (
                "sample.pdf",
                b"fake pdf content",
                "application/pdf"
            )
        }
    )

    assert response.status_code == 400
    assert response.json()["detail"] == (
        "Unable to read this PDF. Please upload a valid PDF."
    )


# --------------------------------------------------
# ASK DOCUMENT ENDPOINT TESTS
# --------------------------------------------------

@patch("backend.routes.document_routes.answer_from_document")
def test_ask_document_success(mock_answer):
    mock_answer.return_value = {
        "answer": "Your glucose level is 95 mg/dL.",
        "source": "Blood Glucose: 95 mg/dL",
        "similarity_score": 0.85
    }

    response = client.post(
        "/ask-document",
        json={
            "question": "What is my glucose level?",
            "chunks": [
                "Blood Glucose: 95 mg/dL"
            ]
        }
    )

    assert response.status_code == 200
    assert response.json()["answer"] == (
        "Your glucose level is 95 mg/dL."
    )
    assert response.json()["source"] == (
        "Blood Glucose: 95 mg/dL"
    )
    assert response.json()["similarity_score"] == 0.85
    assert response.json()["status"] == "success"


@patch("backend.routes.document_routes.answer_from_document")
def test_ask_document_failure(mock_answer):
    mock_answer.side_effect = Exception("RAG service error")

    response = client.post(
        "/ask-document",
        json={
            "question": "What is my glucose level?",
            "chunks": [
                "Blood Glucose: 95 mg/dL"
            ]
        }
    )

    assert response.status_code == 502
    assert response.json()["detail"] == (
        "Unable to generate an answer from the document."
    )


# --------------------------------------------------
# ANALYZE PDF ENDPOINT TESTS
# --------------------------------------------------

@patch("backend.routes.document_routes.ReportAnalysis")
@patch("backend.routes.document_routes.answer_from_document_top3")
@patch("backend.routes.document_routes.chunk_pages")
@patch("backend.routes.document_routes.extract_pages_from_pdf")
def test_analyze_pdf_success(
    mock_extract_pages,
    mock_chunk_pages,
    mock_answer,
    mock_report_analysis
):
    mock_extract_pages.return_value = [
        {
            "page_number": 1,
            "text": "Blood Glucose: 95 mg/dL"
        }
    ]

    mock_chunk_pages.return_value = [
        {
            "page_number": 1,
            "text": "Blood Glucose: 95 mg/dL"
        }
    ]

    mock_answer.return_value = {
        "answer": "Your blood glucose level is 95 mg/dL.",
        "sources": [
            {
                "page_number": 1,
                "text": "Blood Glucose: 95 mg/dL",
                "similarity_score": 0.85
            }
        ],
        "source_pages": [1]
    }

    response = client.post(
        "/analyze-pdf",
        files={
            "file": (
                "sample.pdf",
                b"fake pdf content",
                "application/pdf"
            )
        },
        data={
            "question": "What is my blood glucose level?"
        }
    )

    assert response.status_code == 200

    data = response.json()

    assert data["filename"] == "sample.pdf"
    assert data["question"] == (
        "What is my blood glucose level?"
    )
    assert data["answer"] == (
        "Your blood glucose level is 95 mg/dL."
    )
    assert data["source"] == "Blood Glucose: 95 mg/dL"
    assert data["source_page"] == 1
    assert data["source_pages"] == [1]
    assert data["status"] == "success"

    mock_report_analysis.assert_called_once()


@patch("backend.routes.document_routes.ReportAnalysis")
@patch("backend.routes.document_routes.answer_from_document_top3")
@patch("backend.routes.document_routes.chunk_pages")
@patch("backend.routes.document_routes.extract_pages_from_pdf")
def test_analyze_pdf_no_relevant_information(
    mock_extract_pages,
    mock_chunk_pages,
    mock_answer,
    mock_report_analysis
):
    mock_extract_pages.return_value = [
        {
            "page_number": 1,
            "text": "Blood Glucose: 95 mg/dL"
        }
    ]

    mock_chunk_pages.return_value = [
        {
            "page_number": 1,
            "text": "Blood Glucose: 95 mg/dL"
        }
    ]

    mock_answer.return_value = {
        "answer": (
            "The uploaded document does not contain relevant information."
        ),
        "sources": [],
        "source_pages": []
    }

    response = client.post(
        "/analyze-pdf",
        files={
            "file": (
                "sample.pdf",
                b"fake pdf content",
                "application/pdf"
            )
        },
        data={
            "question": "What is the electricity bill?"
        }
    )

    assert response.status_code == 200

    data = response.json()

    assert data["answer"] == (
        "The uploaded document does not contain relevant information."
    )
    assert data["source"] is None
    assert data["source_page"] is None
    assert data["sources"] == []
    assert data["source_pages"] == []
    assert data["status"] == "success"

    mock_report_analysis.assert_called_once()


def test_analyze_pdf_invalid_extension():
    response = client.post(
        "/analyze-pdf",
        files={
            "file": (
                "sample.txt",
                b"sample text",
                "text/plain"
            )
        },
        data={
            "question": "What is my glucose level?"
        }
    )

    assert response.status_code == 400


def test_analyze_pdf_too_large():
    large_file = b"a" * (10 * 1024 * 1024 + 1)

    response = client.post(
        "/analyze-pdf",
        files={
            "file": (
                "large.pdf",
                large_file,
                "application/pdf"
            )
        },
        data={
            "question": "What is my glucose level?"
        }
    )

    assert response.status_code == 413


def test_analyze_pdf_empty_question():
    response = client.post(
        "/analyze-pdf",
        files={
            "file": (
                "sample.pdf",
                b"fake pdf content",
                "application/pdf"
            )
        },
        data={
            "question": ""
        }
    )

    assert response.status_code == 422


@patch("backend.routes.document_routes.extract_pages_from_pdf")
def test_analyze_pdf_extraction_failure(mock_extract_pages):
    mock_extract_pages.side_effect = Exception(
        "PDF extraction error"
    )

    response = client.post(
        "/analyze-pdf",
        files={
            "file": (
                "sample.pdf",
                b"fake pdf content",
                "application/pdf"
            )
        },
        data={
            "question": "What is my glucose level?"
        }
    )

    assert response.status_code == 500
    assert response.json()["detail"] == (
        "Unable to analyze the uploaded PDF."
    )
