"""Core curriculum hierarchy models (Phase 1 foundation).

Strict board isolation rule:
Every SchoolClass belongs to exactly one EducationBoard.
Every Subject belongs to exactly one EducationBoard and one SchoolClass.
This prevents mixing Tamil Nadu State Board, CBSE, and ICSE data.
"""

from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class EducationBoard(Base):
    __tablename__ = "education_boards"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    code: Mapped[str] = mapped_column(String(32), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(150), unique=True, nullable=False)
    short_name: Mapped[str] = mapped_column(String(60), nullable=False)
    region: Mapped[str] = mapped_column(String(100), nullable=False, default="India")
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_prototype_default: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False
    )

    classes: Mapped[list["SchoolClass"]] = relationship(
        back_populates="board", cascade="all, delete-orphan"
    )
    subjects: Mapped[list["Subject"]] = relationship(
        back_populates="board", cascade="all, delete-orphan"
    )


class SchoolClass(Base):
    __tablename__ = "school_classes"
    __table_args__ = (
        UniqueConstraint("board_id", "level", name="uq_school_classes_board_level"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    board_id: Mapped[int] = mapped_column(
        ForeignKey("education_boards.id", ondelete="CASCADE"), nullable=False, index=True
    )
    level: Mapped[int] = mapped_column(Integer, nullable=False)
    name: Mapped[str] = mapped_column(String(50), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False
    )

    board: Mapped["EducationBoard"] = relationship(back_populates="classes")
    subjects: Mapped[list["Subject"]] = relationship(
        back_populates="school_class", cascade="all, delete-orphan"
    )


class Subject(Base):
    __tablename__ = "subjects"
    __table_args__ = (
        UniqueConstraint("board_id", "class_id", "code", name="uq_subjects_board_class_code"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    board_id: Mapped[int] = mapped_column(
        ForeignKey("education_boards.id", ondelete="CASCADE"), nullable=False, index=True
    )
    class_id: Mapped[int] = mapped_column(
        ForeignKey("school_classes.id", ondelete="CASCADE"), nullable=False, index=True
    )
    code: Mapped[str] = mapped_column(String(32), nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Honest Phase 1 status flags — updated in Phases 2 and 3 once real data is uploaded & verified.
    has_verified_syllabus: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    has_verified_blueprint: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    pyq_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False
    )

    board: Mapped["EducationBoard"] = relationship(back_populates="subjects")
    school_class: Mapped["SchoolClass"] = relationship(back_populates="subjects")
