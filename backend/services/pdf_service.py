
# Import the PyMuPDF library
import pymupdf


# Function to extract text from a PDF
def extract_text_from_pdf(pdf_bytes: bytes) -> str:

    # Open the PDF using its byte data
    document = pymupdf.open(
        stream=pdf_bytes,
        filetype="pdf"
    )

    # Store extracted text from all pages
    extracted_pages = []

    # Read each page one by one
    for page_number, page in enumerate(document, start=1):

        # Extract text from the current page
        page_text = page.get_text()

        # Add the text if the page contains readable content
        if page_text.strip():
            extracted_pages.append(
                f"\n--- Page {page_number} ---\n{page_text}"
            )

    # Close the PDF document
    document.close()

    # Combine all extracted page text
    extracted_text = "\n".join(extracted_pages)

    # Check whether any text was extracted
    if not extracted_text.strip():
        raise ValueError(
            "No readable text found in the PDF."
        )

    # Return the extracted text
    return extracted_text
def extract_pages_from_pdf(pdf_bytes: bytes) -> list[dict]:
    # Open the PDF from its byte content
    document = pymupdf.open(
        stream=pdf_bytes,
        filetype="pdf"
    )

    pages = []

    # Read each page separately
    for page_number, page in enumerate(document, start=1):

        # Extract text from the current page
        page_text = page.get_text()

        # Store only pages containing readable text
        if page_text.strip():
            pages.append({
                "page_number": page_number,
                "text": page_text.strip()
            })

    # Close the PDF
    document.close()

    # Check whether readable text was found
    if not pages:
        raise ValueError("No readable text found in the PDF.")

    return pages