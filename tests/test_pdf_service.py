
# Import Path to locate the PDF file
from pathlib import Path

# Import PDF extraction functions
from backend.services.pdf_service import (
    extract_text_from_pdf,
    extract_pages_from_pdf
)

# Locate the sample PDF in the project root
PDF_PATH = Path(__file__).resolve().parents[1] / "sample_report.pdf"


# Test whether text can be extracted from the PDF
def test_extract_text_from_pdf():

    # Read the PDF as bytes
    pdf_bytes = PDF_PATH.read_bytes()

    # Extract the text
    extracted_text = extract_text_from_pdf(pdf_bytes)

    # Check whether extracted text is not empty
    assert extracted_text.strip()

    # Check whether the report contains blood glucose information
    assert "Blood Glucose" in extracted_text


# Test whether page numbers are preserved
def test_extract_pages_from_pdf():

    # Read the PDF as bytes
    pdf_bytes = PDF_PATH.read_bytes()

    # Extract individual pages
    pages = extract_pages_from_pdf(pdf_bytes)

    # Check whether at least one page was extracted
    assert len(pages) > 0

    # Check whether the first page number is correct
    assert pages[0]["page_number"] == 1

    # Check whether page text is available
    assert pages[0]["text"].strip()

def test_extract_text_from_empty_pdf():
    import pytest
    import pymupdf
    from backend.services.pdf_service import extract_text_from_pdf

    document = pymupdf.open()
    document.new_page()

    pdf_bytes = document.tobytes()
    document.close()

    with pytest.raises(ValueError, match="No readable text found"):
        extract_text_from_pdf(pdf_bytes)


def test_extract_pages_from_empty_pdf():
    import pytest
    import pymupdf
    from backend.services.pdf_service import extract_pages_from_pdf

    document = pymupdf.open()
    document.new_page()

    pdf_bytes = document.tobytes()
    document.close()

    with pytest.raises(ValueError, match="No readable text found"):
        extract_pages_from_pdf(pdf_bytes)
