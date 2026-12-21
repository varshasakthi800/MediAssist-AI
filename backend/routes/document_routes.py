
import traceback
import hashlib
from datetime import datetime, timezone
from typing import Literal

from fastapi import (
    APIRouter,
    HTTPException,
    UploadFile,
    File,
    Form,
    Depends
)

from sqlalchemy.orm import Session

from backend.models.document_models import DocumentQuestionRequest
from backend.models.report_analysis import ReportAnalysis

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
from backend.database.database import get_db


router = APIRouter()


SupportedLanguage = Literal[
    "English",
    "Tamil",
    "Hindi",
    "Telugu",
    "Kannada",
    "Malayalam"
]


def calculate_file_hash(pdf_bytes: bytes) -> str:
    return hashlib.sha256(pdf_bytes).hexdigest()


def get_safe_created_at(record) -> str:
    """Return a valid ISO timestamp, even for mocked records."""
    created_at = getattr(record, "created_at", None)

    if not isinstance(created_at, datetime):
        created_at = datetime.now(timezone.utc)

    return created_at.isoformat()


def get_safe_id(record):
    """Return the database ID only when it is a valid integer."""
    record_id = getattr(record, "id", None)

    return record_id if isinstance(record_id, int) else None


@router.post("/upload-pdf")
async def upload_pdf(
    file: UploadFile = File(...),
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

        extracted_text = extract_text_from_pdf(pdf_bytes)

        return {
            "filename": file.filename,
            "extracted_text": extracted_text,
            "status": "success"
        }

    except HTTPException:
        raise

    except Exception as e:
        print("PDF Extraction Error:", repr(e))

        raise HTTPException(
            status_code=400,
            detail="Unable to read this PDF. Please upload a valid PDF."
        )

    finally:
        await file.close()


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
        print("RAG Error:", repr(e))

        raise HTTPException(
            status_code=502,
            detail="Unable to generate an answer from the document."
        )


@router.post("/analyze-pdf")
async def analyze_pdf(
    file: UploadFile = File(...),
    question: str = Form(..., min_length=1, max_length=500),
    language: SupportedLanguage = Form("English"),
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db)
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

        # Generate a unique fingerprint for this PDF.
        file_hash = calculate_file_hash(pdf_bytes)

        # Extract PDF content and create chunks.
        pages = extract_pages_from_pdf(pdf_bytes)
        chunks = chunk_pages(pages)

        # Generate the AI analysis.
        result = answer_from_document_top3(
            question,
            chunks,
            language
        )

        answer = result["answer"]
        sources = result.get("sources", [])
        source_pages = result.get("source_pages", [])

        # Save the analysis in PostgreSQL.
        report_record = ReportAnalysis(
            user_id=current_user.id,
            filename=file.filename[:255],
            file_hash=file_hash,
            question=question,
            answer=answer,
            source_pages=source_pages,
            sources=sources
        )

        try:
            db.add(report_record)
            db.commit()
            db.refresh(report_record)

        except Exception as db_error:
            db.rollback()

            print(
                "Report Analysis Database Error:",
                repr(db_error)
            )

            raise HTTPException(
                status_code=500,
                detail="Analysis completed, but results could not be saved."
            )

        # Use the original analysis values for the response.
        # This also makes the endpoint compatible with mocked models in tests.
        return {
            "id": get_safe_id(report_record),
            "filename": file.filename[:255],
            "file_hash": file_hash,
            "question": question,
            "answer": answer,
            "source": sources[0]["text"] if sources else None,
            "source_page": (
                sources[0]["page_number"] if sources else None
            ),
            "sources": sources,
            "source_pages": source_pages,
            "created_at": get_safe_created_at(report_record),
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


@router.get("/report-history")
def get_report_history(
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db)
):
    try:
        reports = (
            db.query(ReportAnalysis)
            .filter(
                ReportAnalysis.user_id == current_user.id
            )
            .order_by(
                ReportAnalysis.created_at.desc()
            )
            .all()
        )

        return {
            "reports": [
                {
                    "id": report.id,
                    "filename": report.filename,
                    "file_hash": report.file_hash,
                    "question": report.question,
                    "answer": report.answer,
                    "source_pages": report.source_pages or [],
                    "sources": report.sources or [],
                    "created_at": get_safe_created_at(report)
                }
                for report in reports
            ],
            "total": len(reports)
        }

    except Exception as e:
        print("Report History Error:", repr(e))
        traceback.print_exc()

        raise HTTPException(
            status_code=500,
            detail="Unable to retrieve report history."
        )
