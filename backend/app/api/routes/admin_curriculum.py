"""Admin routes for managing boards, classes, subjects, and overview stats."""

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import require_admin
from app.db.session import get_db
from app.models.blueprint import ExaminationBlueprint
from app.models.curriculum import EducationBoard, SchoolClass, Subject
from app.models.pyq import ExtractedQuestion, PreviousYearPaper
from app.models.syllabus import Syllabus
from app.models.user import User
from app.schemas.admin import (
    AdminOverviewResponse,
    BoardCreateRequest,
    BoardUpdateRequest,
    ClassCreateRequest,
    ClassUpdateRequest,
    SubjectCreateRequest,
    SubjectUpdateRequest,
)
from app.schemas.curriculum import BoardResponse, ClassResponse, SubjectResponse
from app.services.curriculum_sync import ensure_hierarchy_valid

router = APIRouter(prefix="/api/admin", tags=["Admin - Curriculum"])


@router.get("/overview", response_model=AdminOverviewResponse)
def get_admin_overview(
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> AdminOverviewResponse:
    return AdminOverviewResponse(
        boards_count=db.scalar(select(func.count(EducationBoard.id))) or 0,
        classes_count=db.scalar(select(func.count(SchoolClass.id))) or 0,
        subjects_count=db.scalar(select(func.count(Subject.id))) or 0,
        syllabuses_total=db.scalar(select(func.count(Syllabus.id))) or 0,
        syllabuses_verified=db.scalar(
            select(func.count(Syllabus.id)).where(Syllabus.verification_status == "verified")
        )
        or 0,
        syllabuses_draft=db.scalar(
            select(func.count(Syllabus.id)).where(Syllabus.verification_status == "draft")
        )
        or 0,
        blueprints_total=db.scalar(select(func.count(ExaminationBlueprint.id))) or 0,
        blueprints_verified=db.scalar(
            select(func.count(ExaminationBlueprint.id)).where(
                ExaminationBlueprint.verification_status == "verified"
            )
        )
        or 0,
        blueprints_draft=db.scalar(
            select(func.count(ExaminationBlueprint.id)).where(
                ExaminationBlueprint.verification_status == "draft"
            )
        )
        or 0,
        pyq_papers_total=db.scalar(select(func.count(PreviousYearPaper.id))) or 0,
        pyq_papers_verified=db.scalar(
            select(func.count(PreviousYearPaper.id)).where(
                PreviousYearPaper.verification_status == "verified"
            )
        )
        or 0,
        questions_pending_review=db.scalar(
            select(func.count(ExtractedQuestion.id)).where(
                ExtractedQuestion.verification_status == "pending_review"
            )
        )
        or 0,
        questions_approved=db.scalar(
            select(func.count(ExtractedQuestion.id)).where(
                ExtractedQuestion.verification_status == "approved"
            )
        )
        or 0,
    )


# ---------------------------------------------------------------------------
# Boards
# ---------------------------------------------------------------------------
@router.get("/boards", response_model=list[BoardResponse])
def admin_list_boards(
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> list[BoardResponse]:
    boards = db.scalars(
        select(EducationBoard).order_by(
            EducationBoard.is_prototype_default.desc(), EducationBoard.name.asc()
        )
    ).all()
    return [BoardResponse.model_validate(b) for b in boards]


@router.post("/boards", response_model=BoardResponse, status_code=status.HTTP_201_CREATED)
def admin_create_board(
    payload: BoardCreateRequest,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> BoardResponse:
    duplicate = db.scalar(
        select(EducationBoard).where(
            (EducationBoard.code == payload.code) | (EducationBoard.name == payload.name)
        )
    )
    if duplicate is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A board with that code or name already exists.",
        )

    board = EducationBoard(**payload.model_dump())
    db.add(board)
    db.commit()
    db.refresh(board)
    return BoardResponse.model_validate(board)


@router.patch("/boards/{board_id}", response_model=BoardResponse)
def admin_update_board(
    board_id: int,
    payload: BoardUpdateRequest,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> BoardResponse:
    board = db.get(EducationBoard, board_id)
    if board is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Board not found.")

    data = payload.model_dump(exclude_unset=True)
    if "name" in data and data["name"] != board.name:
        dup = db.scalar(select(EducationBoard).where(EducationBoard.name == data["name"]))
        if dup is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Another board already uses that name.",
            )

    for key, value in data.items():
        setattr(board, key, value)
    db.add(board)
    db.commit()
    db.refresh(board)
    return BoardResponse.model_validate(board)


@router.delete("/boards/{board_id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete_board(
    board_id: int,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> None:
    board = db.get(EducationBoard, board_id)
    if board is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Board not found.")
    db.delete(board)
    db.commit()


# ---------------------------------------------------------------------------
# Classes
# ---------------------------------------------------------------------------
@router.get("/classes", response_model=list[ClassResponse])
def admin_list_classes(
    board_id: int | None = Query(default=None),
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> list[ClassResponse]:
    stmt = select(SchoolClass)
    if board_id is not None:
        stmt = stmt.where(SchoolClass.board_id == board_id)
    stmt = stmt.order_by(SchoolClass.board_id.asc(), SchoolClass.level.asc())
    return [ClassResponse.model_validate(c) for c in db.scalars(stmt).all()]


@router.post("/classes", response_model=ClassResponse, status_code=status.HTTP_201_CREATED)
def admin_create_class(
    payload: ClassCreateRequest,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> ClassResponse:
    if db.get(EducationBoard, payload.board_id) is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Education board not found.",
        )

    dup = db.scalar(
        select(SchoolClass).where(
            SchoolClass.board_id == payload.board_id,
            SchoolClass.level == payload.level,
        )
    )
    if dup is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This class level already exists for the selected board.",
        )

    school_class = SchoolClass(**payload.model_dump())
    db.add(school_class)
    db.commit()
    db.refresh(school_class)
    return ClassResponse.model_validate(school_class)


@router.patch("/classes/{class_id}", response_model=ClassResponse)
def admin_update_class(
    class_id: int,
    payload: ClassUpdateRequest,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> ClassResponse:
    school_class = db.get(SchoolClass, class_id)
    if school_class is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Class not found.")
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(school_class, key, value)
    db.add(school_class)
    db.commit()
    db.refresh(school_class)
    return ClassResponse.model_validate(school_class)


@router.delete("/classes/{class_id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete_class(
    class_id: int,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> None:
    school_class = db.get(SchoolClass, class_id)
    if school_class is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Class not found.")
    db.delete(school_class)
    db.commit()


# ---------------------------------------------------------------------------
# Subjects
# ---------------------------------------------------------------------------
@router.get("/subjects", response_model=list[SubjectResponse])
def admin_list_subjects(
    board_id: int | None = Query(default=None),
    class_id: int | None = Query(default=None),
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> list[SubjectResponse]:
    stmt = select(Subject)
    if board_id is not None:
        stmt = stmt.where(Subject.board_id == board_id)
    if class_id is not None:
        stmt = stmt.where(Subject.class_id == class_id)
    stmt = stmt.order_by(Subject.board_id.asc(), Subject.class_id.asc(), Subject.name.asc())
    return [SubjectResponse.model_validate(s) for s in db.scalars(stmt).all()]


@router.post("/subjects", response_model=SubjectResponse, status_code=status.HTTP_201_CREATED)
def admin_create_subject(
    payload: SubjectCreateRequest,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> SubjectResponse:
    ensure_hierarchy_valid(db, payload.board_id, payload.class_id)

    dup = db.scalar(
        select(Subject).where(
            Subject.board_id == payload.board_id,
            Subject.class_id == payload.class_id,
            Subject.code == payload.code,
        )
    )
    if dup is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A subject with this code already exists for the selected board and class.",
        )

    subject = Subject(
        **payload.model_dump(),
        has_verified_syllabus=False,
        has_verified_blueprint=False,
        pyq_count=0,
    )
    db.add(subject)
    db.commit()
    db.refresh(subject)
    return SubjectResponse.model_validate(subject)


@router.patch("/subjects/{subject_id}", response_model=SubjectResponse)
def admin_update_subject(
    subject_id: int,
    payload: SubjectUpdateRequest,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> SubjectResponse:
    subject = db.get(Subject, subject_id)
    if subject is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Subject not found.")
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(subject, key, value)
    db.add(subject)
    db.commit()
    db.refresh(subject)
    return SubjectResponse.model_validate(subject)


@router.delete("/subjects/{subject_id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete_subject(
    subject_id: int,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> None:
    subject = db.get(Subject, subject_id)
    if subject is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Subject not found.")
    db.delete(subject)
    db.commit()
