"""Previous-year question paper (PYQ) and extracted question ORM models (Phase 3).

Strict board isolation & copyright tracking:
- Every uploaded PDF belongs to exactly one board, class, and subject.
- Every extracted question carries its source paper, page number, and verification status.
- Only approved/verified questions and allowed license types are exposed to students.
"""

from datetime import datetime, timezone

from sqlalchemy import (
    JSON,
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class PreviousYearPaper(Base):
    __tablename__ = "previous_year_papers"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    board_id: Mapped[int] = mapped_column(
        ForeignKey("education_boards.id", ondelete="CASCADE"), nullable=False, index=True
    )
    class_id: Mapped[int] = mapped_column(
        ForeignKey("school_classes.id", ondelete="CASCADE"), nullable=False, index=True
    )
    subject_id: Mapped[int] = mapped_column(
        ForeignKey("subjects.id", ondelete="CASCADE"), nullable=False, index=True
    )
    syllabus_id: Mapped[int | None] = mapped_column(
        ForeignKey("syllabuses.id", ondelete="SET NULL"), nullable=True, index=True
    )

    title: Mapped[str] = mapped_column(String(220), nullable=False)
    academic_year: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    exam_type: Mapped[str] = mapped_column(String(40), nullable=False, default="public_exam")
    document_kind: Mapped[str] = mapped_column(
        String(30), nullable=False, default="question_paper"
    )
    linked_question_paper_id: Mapped[int | None] = mapped_column(
        ForeignKey("previous_year_papers.id", ondelete="SET NULL"), nullable=True
    )

    # Stored PDF metadata
    original_filename: Mapped[str] = mapped_column(String(255), nullable=False)
    stored_filename: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    file_size_bytes: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    page_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    # Copyright / license tracking (Section 8)
    source_name: Mapped[str] = mapped_column(String(200), nullable=False)
    source_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    license_type: Mapped[str] = mapped_column(
        String(40), nullable=False, default="official_public", index=True
    )

    # Extraction & scanned-PDF detection state
    is_scanned: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    scanned_pages_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    ocr_required: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    extraction_method: Mapped[str] = mapped_column(
        String(40), nullable=False, default="pending"
    )
    extraction_status: Mapped[str] = mapped_column(
        String(30), nullable=False, default="uploaded"
    )
    extraction_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    raw_extracted_text: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Admin verification: "draft" | "verified" | "rejected"
    verification_status: Mapped[str] = mapped_column(
        String(20), nullable=False, default="draft", index=True
    )
    uploaded_by_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    verified_by_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    board = relationship("EducationBoard")
    school_class = relationship("SchoolClass")
    subject = relationship("Subject")
    syllabus = relationship("Syllabus")
    extracted_questions: Mapped[list["ExtractedQuestion"]] = relationship(
        back_populates="paper",
        cascade="all, delete-orphan",
        order_by="ExtractedQuestion.source_page, ExtractedQuestion.id",
    )


class ExtractedQuestion(Base):
    __tablename__ = "extracted_questions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    paper_id: Mapped[int] = mapped_column(
        ForeignKey("previous_year_papers.id", ondelete="CASCADE"), nullable=False, index=True
    )
    board_id: Mapped[int] = mapped_column(
        ForeignKey("education_boards.id", ondelete="CASCADE"), nullable=False, index=True
    )
    class_id: Mapped[int] = mapped_column(
        ForeignKey("school_classes.id", ondelete="CASCADE"), nullable=False, index=True
    )
    subject_id: Mapped[int] = mapped_column(
        ForeignKey("subjects.id", ondelete="CASCADE"), nullable=False, index=True
    )
    academic_year: Mapped[str] = mapped_column(String(20), nullable=False, index=True)

    # Question structure
    section_code: Mapped[str | None] = mapped_column(String(40), nullable=True)
    question_number: Mapped[str] = mapped_column(String(30), nullable=False)
    parent_question_number: Mapped[str | None] = mapped_column(String(30), nullable=True)
    question_text: Mapped[str] = mapped_column(Text, nullable=False)
    options_json: Mapped[list | None] = mapped_column(JSON, nullable=True)
    question_type: Mapped[str] = mapped_column(String(80), nullable=False, default="Short Answer")
    marks: Mapped[int] = mapped_column(Integer, nullable=False, default=1)

    # Syllabus & concept classification
    chapter_id: Mapped[int | None] = mapped_column(
        ForeignKey("chapters.id", ondelete="SET NULL"), nullable=True, index=True
    )
    chapter_name: Mapped[str | None] = mapped_column(String(200), nullable=True)
    topic: Mapped[str | None] = mapped_column(String(200), nullable=True)
    sub_topic: Mapped[str | None] = mapped_column(String(200), nullable=True)
    difficulty: Mapped[str] = mapped_column(String(20), nullable=False, default="medium")
    competency: Mapped[str] = mapped_column(String(40), nullable=False, default="understanding")
    answer_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    source_page: Mapped[int | None] = mapped_column(Integer, nullable=True)

    # AI vs human traceability
    ai_confidence: Mapped[float | None] = mapped_column(Float, nullable=True)
    classification_source: Mapped[str] = mapped_column(
        String(30), nullable=False, default="heuristic"
    )
    verification_status: Mapped[str] = mapped_column(
        String(25), nullable=False, default="pending_review", index=True
    )
    is_out_of_syllabus: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, index=True
    )
    syllabus_match_note: Mapped[str | None] = mapped_column(String(255), nullable=True)
    review_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    reviewed_by_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    paper: Mapped["PreviousYearPaper"] = relationship(back_populates="extracted_questions")
    chapter = relationship("Chapter")
