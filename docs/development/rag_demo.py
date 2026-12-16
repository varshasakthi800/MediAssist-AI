
# Import required functions
from backend.services.pdf_service import extract_text_from_pdf
from backend.services.text_service import chunk_text
from backend.services.rag_service import answer_from_document

# Open the sample medical PDF
with open("sample_report.pdf", "rb") as pdf_file:
    pdf_bytes = pdf_file.read()

# Extract text from the PDF
extracted_text = extract_text_from_pdf(pdf_bytes)

# Divide the text into smaller chunks
chunks = chunk_text(extracted_text, chunk_size=10, overlap=3)

# Ask a question about the medical document
question = "What is my blood glucose level?"

# Generate an answer using the RAG pipeline
result = answer_from_document(question, chunks)

# Display the results
print("User Question:", question)

print("\nAI Generated Answer:")
print(result["answer"])

print("\nRetrieved Source:")
print(result["source"])

print("\nSimilarity Score:")
print(result["similarity_score"])
