
# Import the function we want to test
from backend.services.text_service import chunk_text


# Test whether text is divided into multiple chunks
def test_chunk_text_creates_multiple_chunks():

    text = "one two three four five six seven eight nine ten"

    # Call the actual function
    chunks = chunk_text(text, chunk_size=4, overlap=1)

    # Check whether multiple chunks were created
    assert len(chunks) > 1

    # Check whether every chunk contains text
    assert all(chunk.strip() for chunk in chunks)


# Import pytest to check expected errors
import pytest


# Test invalid chunk size
def test_invalid_chunk_size():

    with pytest.raises(ValueError):
        chunk_text("hello world", chunk_size=0, overlap=0)


# Test negative overlap
def test_negative_overlap():

    with pytest.raises(ValueError):
        chunk_text("hello world", chunk_size=5, overlap=-1)


# Test overlap equal to chunk size
def test_overlap_equal_to_chunk_size():

    with pytest.raises(ValueError):
        chunk_text("hello world", chunk_size=5, overlap=5)


def test_chunk_pages_preserves_page_numbers():
    from backend.services.text_service import chunk_pages

    pages = [
        {"page_number": 1, "text": "one two three four"},
        {"page_number": 2, "text": "five six seven eight"}
    ]

    result = chunk_pages(pages, chunk_size=2, overlap=0)

    assert len(result) == 4
    assert result[0]["page_number"] == 1
    assert result[2]["page_number"] == 2
    assert result[0]["text"] == "one two"
    assert result[2]["text"] == "five six"


def test_chunk_pages_with_empty_pages():
    from backend.services.text_service import chunk_pages

    pages = []

    result = chunk_pages(pages)

    assert result == []


def test_chunk_pages_with_empty_page_text():
    from backend.services.text_service import chunk_pages

    pages = [
        {"page_number": 1, "text": ""}
    ]

    result = chunk_pages(pages)

    assert result == []
