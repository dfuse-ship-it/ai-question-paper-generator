"""Shared validation and readiness-sync helpers for curriculum, syllabuses, blueprints, and PYQs."""

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.blueprint import ExaminationBlueprint
from app.models.curriculum import EducationBoard, SchoolClass, Subject
from app.models.pyq import PreviousYearPaper
from app.models.syllabus import Syllabus


def ensure_hierarchy_valid(
    db: Session,
    board_id: int,
    class_id: int,
    subject_id: int | None = None,
) -> tuple[EducationBoard, SchoolClass, Subject | None]:
    """Verify board, class, and optional subject exist and belong strictly together."""
    board = db.get(EducationBoard, board_id)
    if board is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Education board not found.",
        )

    school_class = db.get(SchoolClass, class_id)
    if school_class is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Class not found.",
        )
    if school_class.board_id != board.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Selected class does not belong to the chosen education board.",
        )

    subject: Subject | None = None
    if subject_id is not None:
        subject = db.get(Subject, subject_id)
        if subject is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Subject not found.",
            )
        if subject.board_id != board.id or subject.class_id != school_class.id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Selected subject does not belong to the chosen board and class.",
            )

    return board, school_class, subject


def sync_subject_readiness(db: Session, subject_id: int) -> None:
    """Recompute verified syllabus, blueprint, and PYQ paper counts from real DB rows."""
    subject = db.get(Subject, subject_id)
    if subject is None:
        return

    verified_syllabus_count = (
        db.scalar(
            select(func.count(Syllabus.id)).where(
                Syllabus.subject_id == subject_id,
                Syllabus.verification_status == "verified",
                Syllabus.is_active.is_(True),
            )
        )
        or 0
    )
    verified_blueprint_count = (
        db.scalar(
            select(func.count(ExaminationBlueprint.id)).where(
                ExaminationBlueprint.subject_id == subject_id,
                ExaminationBlueprint.verification_status == "verified",
                ExaminationBlueprint.is_active.is_(True),
            )
        )
        or 0
    )
    verified_pyq_count = (
        db.scalar(
            select(func.count(PreviousYearPaper.id)).where(
                PreviousYearPaper.subject_id == subject_id,
                PreviousYearPaper.document_kind == "question_paper",
                PreviousYearPaper.verification_status == "verified",
                PreviousYearPaper.license_type != "private_upload",
            )
        )
        or 0
    )

    subject.has_verified_syllabus = verified_syllabus_count > 0
    subject.has_verified_blueprint = verified_blueprint_count > 0
    subject.pyq_count = int(verified_pyq_count)
    db.add(subject)
    db.commit()
