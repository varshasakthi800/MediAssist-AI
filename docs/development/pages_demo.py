from pathlib import Path

from backend.services.pdf_service import extract_pages_from_pdf
from backend.services.text_service import chunk_pages

# Locate the sample PDF
BASE_DIR = Path(__file__).resolve().parents[2]
pdf_path = BASE_DIR / "sample_report.pdf"

# Read the PDF
with open(pdf_path, "rb") as file:
    pdf_bytes = file.read()

# Extract individual pages
pages = extract_pages_from_pdf(pdf_bytes)

# Divide pages into chunks
chunks = chunk_pages(pages, chunk_size=20, overlap=5)

# Display the results
print("\nTOTAL CHUNKS:", len(chunks))

for chunk in chunks:
    print("\nPage Number:", chunk["page_number"])
    print("Chunk Text:", chunk["text"])
    print("--------------------------")