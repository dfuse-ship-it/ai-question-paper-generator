"""Syllabus, chapter, and concept ORM models (Phase 2).

Every syllabus strictly belongs to one board, class, and subject.
New syllabuses start in "draft" status and only become available to the
question paper engine after an administrator verifies them.
"""

from datetime import datetime, timezone

from sqlalchemy import (
    Boolean,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class Syllabus(Base):
    __tablename__ = "syllabuses"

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

    title: Mapped[str] = mapped_column(String(200), nullable=False)
    academic_year: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    version: Mapped[str] = mapped_column(String(40), nullable=False, default="1.0")

    # Source & copyright tracking (Section 8)
    source_name: Mapped[str] = mapped_column(String(200), nullable=False)
    source_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    license_type: Mapped[str] = mapped_column(
        String(40), nullable=False, default="official_public"
    )
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Workflow: "draft" | "verified" | "rejected"
    verification_status: Mapped[str] = mapped_column(
        String(20), nullable=False, default="draft", index=True
    )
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
    chapters: Mapped[list["Chapter"]] = relationship(
        back_populates="syllabus",
        cascade="all, delete-orphan",
        order_by="Chapter.order_index, Chapter.chapter_number",
    )


class Chapter(Base):
    __tablename__ = "chapters"
    __table_args__ = (
        UniqueConstraint("syllabus_id", "chapter_number", name="uq_chapters_syllabus_number"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    syllabus_id: Mapped[int] = mapped_column(
        ForeignKey("syllabuses.id", ondelete="CASCADE"), nullable=False, index=True
    )
    chapter_number: Mapped[int] = mapped_column(Integer, nullable=False)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_deleted_from_syllabus: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    weightage_marks: Mapped[int | None] = mapped_column(Integer, nullable=True)
    order_index: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    syllabus: Mapped["Syllabus"] = relationship(back_populates="chapters")
    concepts: Mapped[list["Concept"]] = relationship(
        back_populates="chapter",
        cascade="all, delete-orphan",
        order_by="Concept.id",
    )


class Concept(Base):
    __tablename__ = "concepts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    chapter_id: Mapped[int] = mapped_column(
        ForeignKey("chapters.id", ondelete="CASCADE"), nullable=False, index=True
    )
    topic: Mapped[str] = mapped_column(String(200), nullable=False)
    sub_topic: Mapped[str | None] = mapped_column(String(200), nullable=True)
    learning_objective: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_deleted_from_syllabus: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    chapter: Mapped["Chapter"] = relationship(back_populates="concepts")
