
# Import the retrieval function

from backend.services.retrieval_service import (
    find_most_relevant_chunk,
    find_most_relevant_page_chunk,
    find_top_relevant_chunks
)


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


# Test whether relevant information is retrieved
def test_retrieve_relevant_chunk():

    question = "What is my blood glucose level?"

    results = find_top_relevant_chunks(
        question,
        chunks,
        top_k=3,
        min_score=0.50
    )

    # Check whether at least one result is returned
    assert len(results) > 0

    # Check whether the correct chunk is retrieved first
    assert "Blood Glucose" in results[0]["text"]

    # Check whether its score meets the threshold
    assert results[0]["similarity_score"] >= 0.50


import pytest


# Test whether unrelated questions return no chunks
def test_unrelated_question_returns_empty_list():

    question = "What is my electricity bill amount?"

    results = find_top_relevant_chunks(
        question,
        chunks,
        top_k=3,
        min_score=0.50
    )

    # No chunks should meet the threshold
    assert results == []


# Test whether an empty question raises an error
def test_empty_question_raises_error():

    with pytest.raises(ValueError):
        find_top_relevant_chunks(
            "",
            chunks,
            top_k=3,
            min_score=0.50
        )

def test_empty_chunks_raise_error():
    import pytest

    with pytest.raises(ValueError, match="No text chunks available"):
        find_top_relevant_chunks(
            "What is my blood glucose?",
            []
        )


def test_invalid_top_k_raises_error():
    import pytest

    with pytest.raises(ValueError, match="top_k"):
        find_top_relevant_chunks(
            "What is my blood glucose?",
            chunks,
            top_k=0
        )


def test_invalid_min_score_raises_error():
    import pytest

    with pytest.raises(ValueError, match="min_score"):
        find_top_relevant_chunks(
            "What is my blood glucose?",
            chunks,
            min_score=1.5
        )

def test_only_empty_text_chunks_return_empty_list():
    empty_chunks = [
        {"page_number": 1, "text": ""},
        {"page_number": 2, "text": "   "}
    ]

    results = find_top_relevant_chunks(
        "What is my blood glucose?",
        empty_chunks,
        top_k=3,
        min_score=0.50
    )

    assert results == []

def test_min_score_below_negative_one_raises_error():
    import pytest

    with pytest.raises(ValueError, match="min_score"):
        find_top_relevant_chunks(
            "What is my blood glucose?",
            chunks,
            min_score=-1.5
        )


def test_negative_top_k_raises_error():
    import pytest

    with pytest.raises(ValueError, match="top_k"):
        find_top_relevant_chunks(
            "What is my blood glucose?",
            chunks,
            top_k=-1
        )

def test_all_empty_chunks_raise_error():
    import pytest

    empty_chunks = ["", "   ", ""]

    with pytest.raises(ValueError, match="No valid text chunks found"):
        find_most_relevant_chunk(
            "What is my blood glucose?",
            empty_chunks
        )

def test_find_most_relevant_page_chunk():
    from backend.services.retrieval_service import find_most_relevant_page_chunk

    chunks = [
        {"page_number": 1, "text": "Haemoglobin: 13.5 g/dL"},
        {"page_number": 2, "text": "Blood Glucose: 95 mg/dL"}
    ]

    result, score = find_most_relevant_page_chunk(
        "What is my blood glucose level?", chunks
    )

    assert result["page_number"] == 2
    assert result["text"] == "Blood Glucose: 95 mg/dL"
    assert score >= -1

def test_page_chunk_retrieval_with_empty_chunks():
    import pytest

    with pytest.raises(ValueError, match="No text chunks available"):
        find_most_relevant_page_chunk(
            "What is my blood glucose level?", []
        )

def test_page_chunk_retrieval_with_empty_question():
    import pytest

    chunks = [
        {"page_number": 1, "text": "Blood Glucose: 95 mg/dL"}
    ]

    with pytest.raises(ValueError, match="Question cannot be empty"):
        find_most_relevant_page_chunk("", chunks)

def test_page_chunk_retrieval_with_only_empty_text():
    import pytest

    chunks = [
        {"page_number": 1, "text": ""},
        {"page_number": 2, "text": "   "}
    ]

    with pytest.raises(ValueError, match="No valid text chunks found"):
        find_most_relevant_page_chunk(
            "What is my blood glucose level?", chunks
        )

def test_find_most_relevant_chunk():
    from backend.services.retrieval_service import find_most_relevant_chunk

    chunks = [
        "Haemoglobin: 13.5 g/dL",
        "Blood Glucose: 95 mg/dL"
    ]

    result, score = find_most_relevant_chunk(
        "What is my blood glucose level?", chunks
    )

    assert result == "Blood Glucose: 95 mg/dL"
    assert score >= -1
def test_find_most_relevant_chunk_with_empty_chunks():
    import pytest

    with pytest.raises(ValueError, match="No text chunks available"):
        find_most_relevant_chunk(
            "What is my blood glucose level?", []
        )

def test_find_most_relevant_chunk_with_empty_question():
    import pytest

    chunks = ["Blood Glucose: 95 mg/dL"]

    with pytest.raises(ValueError, match="Question cannot be empty"):
        find_most_relevant_chunk("", chunks)

def test_find_most_relevant_chunk_with_only_empty_text():
    import pytest

    chunks = ["", "   ", ""]

    with pytest.raises(ValueError, match="No valid text chunks found"):
        find_most_relevant_chunk(
            "What is my blood glucose level?", chunks
        )