"""Student dashboard summary endpoint returning real database state."""

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import get_settings
from app.db.session import get_db
from app.models.blueprint import ExaminationBlueprint
from app.models.curriculum import EducationBoard, SchoolClass, Subject
from app.models.pyq import PreviousYearPaper
from app.models.generated import GeneratedPaper
from app.models.syllabus import Syllabus
from app.models.user import User
from app.schemas.curriculum import (
    BoardResponse,
    ClassResponse,
    DashboardSummaryResponse,
    SelectedCurriculumSummary,
    SubjectResponse,
)

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])


@router.get("/summary", response_model=DashboardSummaryResponse)
def get_dashboard_summary(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DashboardSummaryResponse:
    settings = get_settings()
    recent = db.scalars(select(GeneratedPaper).where(GeneratedPaper.user_id == current_user.id)
                        .order_by(GeneratedPaper.id.desc()).limit(5)).all()
    generated_count = db.scalar(select(func.count(GeneratedPaper.id)).where(
        GeneratedPaper.user_id == current_user.id)) or 0

    supported_boards_count = (
        db.scalar(
            select(func.count(EducationBoard.id)).where(EducationBoard.is_active.is_(True))
        )
        or 0
    )
    verified_syllabuses_count = (
        db.scalar(
            select(func.count(Syllabus.id)).where(
                Syllabus.verification_status == "verified",
                Syllabus.is_active.is_(True),
            )
        )
        or 0
    )
    verified_blueprints_count = (
        db.scalar(
            select(func.count(ExaminationBlueprint.id)).where(
                ExaminationBlueprint.verification_status == "verified",
                ExaminationBlueprint.is_active.is_(True),
            )
        )
        or 0
    )
    pyq_papers_uploaded = (
        db.scalar(
            select(func.count(PreviousYearPaper.id)).where(
                PreviousYearPaper.document_kind == "question_paper",
                PreviousYearPaper.verification_status == "verified",
                PreviousYearPaper.license_type != "private_upload",
            )
        )
        or 0
    )

    selected_board = (
        db.get(EducationBoard, current_user.preferred_board_id)
        if current_user.preferred_board_id
        else None
    )
    selected_class = (
        db.get(SchoolClass, current_user.preferred_class_id)
        if current_user.preferred_class_id
        else None
    )
    selected_subject = (
        db.get(Subject, current_user.preferred_subject_id)
        if current_user.preferred_subject_id
        else None
    )

    if verified_syllabuses_count == 0 and verified_blueprints_count == 0:
        notice = (
            "Dataset is currently empty. An administrator can upload and verify "
            "official syllabuses and examination blueprints from the Admin Panel. "
            "Upload and review previous-year papers to enable historical selection."
        )
    elif pyq_papers_uploaded == 0:
        notice = (
            f"{verified_syllabuses_count} verified syllabus(es) and "
            f"{verified_blueprints_count} verified blueprint(s) loaded. "
            "No verified previous-year question papers have been uploaded yet."
        )
    else:
        notice = (
            f"{verified_syllabuses_count} verified syllabus(es), "
            f"{verified_blueprints_count} verified blueprint(s), and "
            f"{int(pyq_papers_uploaded)} PYQ paper(s) available."
        )

    return DashboardSummaryResponse(
        user_name=current_user.full_name,
        user_role=current_user.role,
        supported_boards_count=supported_boards_count,
        selected_curriculum=SelectedCurriculumSummary(
            board=BoardResponse.model_validate(selected_board) if selected_board else None,
            school_class=ClassResponse.model_validate(selected_class) if selected_class else None,
            subject=SubjectResponse.model_validate(selected_subject) if selected_subject else None,
        ),
        pyq_papers_uploaded=int(pyq_papers_uploaded),
        generated_papers_count=generated_count,
        verified_syllabuses_count=verified_syllabuses_count,
        verified_blueprints_count=verified_blueprints_count,
        recent_papers=[{"id": p.id, "title": p.title} for p in recent],
        database_engine="sqlite" if settings.is_sqlite else "postgresql",
        current_phase=6,
        data_status_notice=notice,
    )
