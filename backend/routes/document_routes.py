
import traceback

from fastapi import (
    APIRouter,
    HTTPException,
    UploadFile,
    File,
    Form,
    Depends
)

from backend.models.document_models import DocumentQuestionRequest
from backend.services.pdf_service import (
    extract_text_from_pdf,
    extract_pages_from_pdf
)
from backend.services.rag_service import (
    answer_from_document,
    answer_from_document_top3
)
from backend.services.text_service import chunk_pages
from backend.services.auth_service import get_current_user


# Create a router for document-related endpoints
router = APIRouter()


# PDF upload endpoint - requires authentication
@router.post("/upload-pdf")
async def upload_pdf(
    file: UploadFile = File(...),
    current_user=Depends(get_current_user)
):

    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(
            status_code=400,
            detail="Please upload a PDF file."
        )

    pdf_bytes = await file.read()

    if len(pdf_bytes) > 10 * 1024 * 1024:
        raise HTTPException(
            status_code=413,
            detail="PDF file must be smaller than 10 MB."
        )

    try:
        extracted_text = extract_text_from_pdf(pdf_bytes)

        return {
            "filename": file.filename,
            "extracted_text": extracted_text,
            "status": "success"
        }

    except Exception as e:
        print("PDF Extraction Error:", e)

        raise HTTPException(
            status_code=400,
            detail="Unable to read this PDF. Please upload a valid PDF."
        )

    finally:
        await file.close()


# API endpoint for asking questions about medical documents
# Requires authentication
@router.post("/ask-document")
def ask_document(
    request: DocumentQuestionRequest,
    current_user=Depends(get_current_user)
):

    try:
        question = request.question
        chunks = request.chunks

        result = answer_from_document(question, chunks)

        return {
            "question": question,
            "answer": result["answer"],
            "source": result["source"],
            "similarity_score": result["similarity_score"],
            "status": "success"
        }

    except Exception as e:
        print("RAG Error:", e)

        raise HTTPException(
            status_code=502,
            detail="Unable to generate an answer from the document."
        )


# API endpoint for analyzing uploaded medical PDFs
# Requires authentication
@router.post("/analyze-pdf")
async def analyze_pdf(
    file: UploadFile = File(...),
    question: str = Form(..., min_length=1, max_length=500),
    current_user=Depends(get_current_user)
):

    try:
        if not file.filename or not file.filename.lower().endswith(".pdf"):
            raise HTTPException(
                status_code=400,
                detail="Please upload a PDF file."
            )

        pdf_bytes = await file.read()

        if len(pdf_bytes) > 10 * 1024 * 1024:
            raise HTTPException(
                status_code=413,
                detail="PDF file must be smaller than 10 MB."
            )

        pages = extract_pages_from_pdf(pdf_bytes)
        chunks = chunk_pages(pages)

        result = answer_from_document_top3(question, chunks)

        return {
            "filename": file.filename,
            "question": question,
            "answer": result["answer"],
            "source": result["sources"][0]["text"] if result["sources"] else None,
            "source_page": result["sources"][0]["page_number"] if result["sources"] else None,
            "sources": result["sources"],
            "source_pages": result["source_pages"],
            "status": "success"
        }

    except HTTPException:
        raise

    except Exception as e:
        print("PDF Analysis Error:", repr(e))
        traceback.print_exc()

        raise HTTPException(
            status_code=500,
            detail="Unable to analyze the uploaded PDF."
        )

    finally:
        await file.close()
