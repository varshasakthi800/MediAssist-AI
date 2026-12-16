
# Import the RAG function
from backend.services.rag_service import (
    answer_from_document,
    answer_from_pdf,
    answer_from_document_pages,
    answer_from_document_top3
)

# Import patch for mocking
from unittest.mock import patch


# Sample medical document chunks
chunks = [
    {
        "page_number": 1,
        "text": "Blood Glucose: 95 mg/dL"
    },
    {
        "page_number": 1,
        "text": "Haemoglobin: 13.5 g/dL"
    },
    {
        "page_number": 2,
        "text": "Blood pressure reading: 120/80 mmHg"
    }
]


# Test RAG answer generation using a mock response
@patch("backend.services.rag_service.generate_response")
def test_rag_generates_answer_with_sources(mock_generate):

    # Provide a fake Groq response
    mock_generate.return_value = "Your blood glucose level is 95 mg/dL."

    # Execute the RAG function
    result = answer_from_document_top3(
        "What is my blood glucose level?",
        chunks
    )

    # Check the generated answer
    assert result["answer"] == "Your blood glucose level is 95 mg/dL."

    # Check the retrieved source
    assert len(result["sources"]) > 0

    # Check whether the correct chunk was retrieved
    assert "Blood Glucose" in result["sources"][0]["text"]

    # Check the source page
    assert result["source_pages"] == [1]

    # Verify that the mock Groq function was called once
    mock_generate.assert_called_once()

# Test fallback response for unrelated questions
@patch("backend.services.rag_service.generate_response")
def test_rag_returns_fallback_for_unrelated_question(mock_generate):

    # Ask an unrelated question
    result = answer_from_document_top3(
        "What is my electricity bill amount?",
        chunks
    )

    # Check whether the fallback message is returned
    assert "couldn't find sufficiently relevant information" in result["answer"]

    # Check whether sources are empty
    assert result["sources"] == []

    # Check whether source pages are empty
    assert result["source_pages"] == []

    # Groq should not be called
    mock_generate.assert_not_called()

import pytest
from unittest.mock import patch


@patch("backend.services.rag_service.generate_response")
def test_rag_handles_ai_service_error(mock_generate):
    mock_generate.side_effect = Exception("AI service unavailable")

    with pytest.raises(Exception, match="AI service unavailable"):
        answer_from_document_top3(
            "What is my blood glucose level?",
            chunks
        )

@patch("backend.services.rag_service.generate_response")
def test_rag_returns_fallback_when_no_chunks_match(mock_generate):
    irrelevant_chunks = [
        {"page_number": 1, "text": "This document contains gardening information."}
    ]

    result = answer_from_document_top3(
        "What is my blood glucose level?",
        irrelevant_chunks
    )

    assert result["sources"] == []
    assert result["source_pages"] == []
    assert "couldn't find sufficiently relevant information" in result["answer"]
    mock_generate.assert_not_called()


@patch("backend.services.rag_service.generate_response")
@patch("backend.services.rag_service.find_most_relevant_chunk")
def test_answer_from_document(mock_retrieve, mock_generate):

    mock_retrieve.return_value = (
        "Blood Glucose: 95 mg/dL",
        0.85
    )

    mock_generate.return_value = (
        "Your blood glucose level is 95 mg/dL."
    )

    result = answer_from_document(
        "What is my blood glucose level?",
        ["Blood Glucose: 95 mg/dL"]
    )

    assert result["answer"] == "Your blood glucose level is 95 mg/dL."
    assert result["source"] == "Blood Glucose: 95 mg/dL"
    assert result["similarity_score"] == 0.85

    mock_retrieve.assert_called_once()
    mock_generate.assert_called_once()


@patch("backend.services.rag_service.generate_response")
@patch("backend.services.rag_service.find_most_relevant_page_chunk")
def test_answer_from_pdf(mock_retrieve, mock_generate):

    mock_retrieve.return_value = (
        {
            "page_number": 2,
            "text": "Blood Glucose: 95 mg/dL"
        },
        0.90
    )

    mock_generate.return_value = (
        "Your blood glucose level is 95 mg/dL."
    )

    result = answer_from_pdf(
        "What is my blood glucose level?",
        [{"page_number": 2, "text": "Blood Glucose: 95 mg/dL"}]
    )

    assert result["answer"] == "Your blood glucose level is 95 mg/dL."
    assert result["source"] == "Blood Glucose: 95 mg/dL"
    assert result["page_number"] == 2
    assert result["similarity_score"] == 0.9

    mock_retrieve.assert_called_once()
    mock_generate.assert_called_once()

@patch("backend.services.rag_service.generate_response")
@patch("backend.services.rag_service.find_most_relevant_page_chunk")
def test_answer_from_document_pages(mock_retrieve, mock_generate):

    mock_retrieve.return_value = (
        {
            "page_number": 3,
            "text": "Haemoglobin: 13.5 g/dL"
        },
        0.88
    )

    mock_generate.return_value = (
        "Your haemoglobin value is 13.5 g/dL."
    )

    result = answer_from_document_pages(
        "What is my haemoglobin value?",
        [{"page_number": 3, "text": "Haemoglobin: 13.5 g/dL"}]
    )

    assert result["answer"] == "Your haemoglobin value is 13.5 g/dL."
    assert result["source"] == "Haemoglobin: 13.5 g/dL"
    assert result["page_number"] == 3
    assert result["similarity_score"] == 0.88

    mock_retrieve.assert_called_once()
    mock_generate.assert_called_once()
