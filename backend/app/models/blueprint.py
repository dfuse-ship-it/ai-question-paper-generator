"""Examination blueprint and section ORM models (Phase 2).

Blueprints define the exact structure of an examination paper:
total marks, duration, sections, question types, internal choices,
and optional difficulty / competency / chapter constraints.
"""

from datetime import datetime, timezone

from sqlalchemy import (
    JSON,
    Boolean,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class ExaminationBlueprint(Base):
    __tablename__ = "examination_blueprints"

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

    name: Mapped[str] = mapped_column(String(200), nullable=False)
    exam_type: Mapped[str] = mapped_column(String(40), nullable=False, default="custom_practice")
    academic_year: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    total_marks: Mapped[int] = mapped_column(Integer, nullable=False)
    duration_minutes: Mapped[int] = mapped_column(Integer, nullable=False)

    # Distinguishes official verified exam patterns from custom practice papers.
    is_official: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    verification_status: Mapped[str] = mapped_column(
        String(20), nullable=False, default="draft", index=True
    )

    source_name: Mapped[str | None] = mapped_column(String(200), nullable=True)
    source_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    license_type: Mapped[str] = mapped_column(
        String(40), nullable=False, default="official_public"
    )
    instructions: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Optional structured distributions (percentages summing to 100 when provided)
    difficulty_distribution: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    competency_distribution: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    chapter_constraints: Mapped[list | None] = mapped_column(JSON, nullable=True)

    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_by_id: Mapped[int | None] = mapped_column(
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
    sections: Mapped[list["BlueprintSection"]] = relationship(
        back_populates="blueprint",
        cascade="all, delete-orphan",
        order_by="BlueprintSection.order_index, BlueprintSection.id",
    )


class BlueprintSection(Base):
    __tablename__ = "blueprint_sections"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    blueprint_id: Mapped[int] = mapped_column(
        ForeignKey("examination_blueprints.id", ondelete="CASCADE"), nullable=False, index=True
    )
    section_code: Mapped[str] = mapped_column(String(40), nullable=False)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    question_type: Mapped[str] = mapped_column(String(80), nullable=False)
    total_questions: Mapped[int] = mapped_column(Integer, nullable=False)
    questions_to_answer: Mapped[int] = mapped_column(Integer, nullable=False)
    marks_per_question: Mapped[int] = mapped_column(Integer, nullable=False)
    has_internal_choice: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    is_compulsory: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    instructions: Mapped[str | None] = mapped_column(Text, nullable=True)
    order_index: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    blueprint: Mapped["ExaminationBlueprint"] = relationship(back_populates="sections")
