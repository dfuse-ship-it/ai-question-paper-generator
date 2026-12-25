"""Read-only curriculum lookup endpoints (boards, classes, subjects).

Every board has its own strictly separated classes and subjects.
"""

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.curriculum import EducationBoard, SchoolClass, Subject
from app.schemas.curriculum import BoardResponse, ClassResponse, SubjectResponse

router = APIRouter(prefix="/api", tags=["Curriculum"])


@router.get("/boards", response_model=list[BoardResponse])
def list_boards(db: Session = Depends(get_db)) -> list[BoardResponse]:
    stmt = (
        select(EducationBoard)
        .where(EducationBoard.is_active.is_(True))
        .order_by(EducationBoard.is_prototype_default.desc(), EducationBoard.name.asc())
    )
    boards = db.scalars(stmt).all()
    return [BoardResponse.model_validate(b) for b in boards]


@router.get("/classes", response_model=list[ClassResponse])
def list_classes(
    board_id: int = Query(..., description="Education board ID to filter classes."),
    db: Session = Depends(get_db),
) -> list[ClassResponse]:
    stmt = (
        select(SchoolClass)
        .where(SchoolClass.board_id == board_id, SchoolClass.is_active.is_(True))
        .order_by(SchoolClass.level.asc())
    )
    classes = db.scalars(stmt).all()
    return [ClassResponse.model_validate(c) for c in classes]


@router.get("/subjects", response_model=list[SubjectResponse])
def list_subjects(
    board_id: int = Query(..., description="Education board ID."),
    class_id: int = Query(..., description="Class ID belonging to the selected board."),
    db: Session = Depends(get_db),
) -> list[SubjectResponse]:
    stmt = (
        select(Subject)
        .where(
            Subject.board_id == board_id,
            Subject.class_id == class_id,
            Subject.is_active.is_(True),
        )
        .order_by(Subject.name.asc())
    )
    subjects = db.scalars(stmt).all()
    return [SubjectResponse.model_validate(s) for s in subjects]
