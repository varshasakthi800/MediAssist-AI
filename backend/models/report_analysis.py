
from datetime import datetime, timezone

from sqlalchemy import (
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    JSON,
    CHAR,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.database.database import Base


class ReportAnalysis(Base):
    # PostgreSQL table name
    __tablename__ = "report_analyses"

    # Unique analysis ID
    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True
    )

    # User who performed the analysis
    user_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )

    # Uploaded PDF filename
    filename: Mapped[str] = mapped_column(
        String(255),
        nullable=False
    )

    # SHA-256 fingerprint identifying the uploaded PDF
    file_hash: Mapped[str | None] = mapped_column(
        CHAR(64),
        nullable=True,
        index=True
    )

    # Question asked about the PDF
    question: Mapped[str] = mapped_column(
        String(500),
        nullable=False
    )

    # AI-generated analysis answer
    answer: Mapped[str | None] = mapped_column(
        Text,
        nullable=True
    )

    # Pages used as sources
    source_pages: Mapped[list | None] = mapped_column(
        JSON,
        nullable=True
    )

    # Retrieved source passages
    sources: Mapped[list | None] = mapped_column(
        JSON,
        nullable=True
    )

    # Successful analysis timestamp
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
        index=True
    )

    # Link back to the user
    user = relationship(
        "User",
        back_populates="report_analyses"
    )
