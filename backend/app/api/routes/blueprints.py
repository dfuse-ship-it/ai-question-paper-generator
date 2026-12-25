"""Configurable examination blueprint routes (student read + admin management)."""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.api.deps import require_admin
from app.db.session import get_db
from app.models.blueprint import BlueprintSection, ExaminationBlueprint
from app.models.syllabus import Syllabus
from app.models.user import User
from app.schemas.blueprint import (
    BlueprintCreateRequest,
    BlueprintResponse,
    BlueprintSectionResponse,
    BlueprintUpdateRequest,
    _validate_percentage_dict,
)
from app.schemas.syllabus import VerifyStatusRequest
from app.services.curriculum_sync import ensure_hierarchy_valid, sync_subject_readiness

router = APIRouter(tags=["Examination Blueprints"])


def _serialize_blueprint(bp: ExaminationBlueprint) -> BlueprintResponse:
    sections_out = [
        BlueprintSectionResponse(
            id=s.id,
            blueprint_id=s.blueprint_id,
            section_code=s.section_code,
            title=s.title,
            question_type=s.question_type,
            total_questions=s.total_questions,
            questions_to_answer=s.questions_to_answer,
            marks_per_question=s.marks_per_question,
            section_marks=s.questions_to_answer * s.marks_per_question,
            has_internal_choice=s.has_internal_choice,
            is_compulsory=s.is_compulsory,
            instructions=s.instructions,
            order_index=s.order_index,
        )
        for s in (bp.sections or [])
    ]
    computed = sum(s.section_marks for s in sections_out)
    return BlueprintResponse(
        id=bp.id,
        board_id=bp.board_id,
        class_id=bp.class_id,
        subject_id=bp.subject_id,
        syllabus_id=bp.syllabus_id,
        board_name=bp.board.name if bp.board else None,
        class_name=bp.school_class.name if bp.school_class else None,
        subject_name=bp.subject.name if bp.subject else None,
        syllabus_title=bp.syllabus.title if bp.syllabus else None,
        name=bp.name,
        exam_type=bp.exam_type,
        academic_year=bp.academic_year,
        total_marks=bp.total_marks,
        computed_section_marks=computed,
        marks_match=computed == bp.total_marks,
        duration_minutes=bp.duration_minutes,
        is_official=bp.is_official,
        verification_status=bp.verification_status,
        source_name=bp.source_name,
        source_url=bp.source_url,
        license_type=bp.license_type,
        instructions=bp.instructions,
        difficulty_distribution=bp.difficulty_distribution,
        competency_distribution=bp.competency_distribution,
        chapter_constraints=bp.chapter_constraints,
        is_active=bp.is_active,
        verified_at=bp.verified_at,
        created_at=bp.created_at,
        sections=sections_out,
    )


def _load_blueprint(db: Session, blueprint_id: int) -> ExaminationBlueprint:
    stmt = (
        select(ExaminationBlueprint)
        .options(
            selectinload(ExaminationBlueprint.board),
            selectinload(ExaminationBlueprint.school_class),
            selectinload(ExaminationBlueprint.subject),
            selectinload(ExaminationBlueprint.syllabus),
            selectinload(ExaminationBlueprint.sections),
        )
        .where(ExaminationBlueprint.id == blueprint_id)
    )
    bp = db.scalar(stmt)
    if bp is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Examination blueprint not found.",
        )
    return bp


def _validate_linked_syllabus(
    db: Session,
    syllabus_id: int | None,
    board_id: int,
    class_id: int,
    subject_id: int,
) -> None:
    if syllabus_id is None:
        return
    syllabus = db.get(Syllabus, syllabus_id)
    if syllabus is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Linked syllabus not found.",
        )
    if (
        syllabus.board_id != board_id
        or syllabus.class_id != class_id
        or syllabus.subject_id != subject_id
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Linked syllabus does not match the blueprint's board, class, and subject.",
        )


# ---------------------------------------------------------------------------
# Public / Student Read Endpoints (verified & active only)
# ---------------------------------------------------------------------------
@router.get("/api/blueprints", response_model=list[BlueprintResponse])
def list_verified_blueprints(
    board_id: int | None = Query(default=None),
    class_id: int | None = Query(default=None),
    subject_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
) -> list[BlueprintResponse]:
    stmt = (
        select(ExaminationBlueprint)
        .options(
            selectinload(ExaminationBlueprint.board),
            selectinload(ExaminationBlueprint.school_class),
            selectinload(ExaminationBlueprint.subject),
            selectinload(ExaminationBlueprint.syllabus),
            selectinload(ExaminationBlueprint.sections),
        )
        .where(
            ExaminationBlueprint.verification_status == "verified",
            ExaminationBlueprint.is_active.is_(True),
        )
    )
    if board_id is not None:
        stmt = stmt.where(ExaminationBlueprint.board_id == board_id)
    if class_id is not None:
        stmt = stmt.where(ExaminationBlueprint.class_id == class_id)
    if subject_id is not None:
        stmt = stmt.where(ExaminationBlueprint.subject_id == subject_id)
    stmt = stmt.order_by(
        ExaminationBlueprint.is_official.desc(),
        ExaminationBlueprint.academic_year.desc(),
        ExaminationBlueprint.created_at.desc(),
    )
    return [_serialize_blueprint(bp) for bp in db.scalars(stmt).all()]


@router.get("/api/blueprints/{blueprint_id}", response_model=BlueprintResponse)
def get_verified_blueprint(
    blueprint_id: int,
    db: Session = Depends(get_db),
) -> BlueprintResponse:
    bp = _load_blueprint(db, blueprint_id)
    if bp.verification_status != "verified" or not bp.is_active:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Verified blueprint not found.",
        )
    return _serialize_blueprint(bp)


# ---------------------------------------------------------------------------
# Admin Endpoints
# ---------------------------------------------------------------------------
@router.get("/api/admin/blueprints", response_model=list[BlueprintResponse])
def admin_list_blueprints(
    board_id: int | None = Query(default=None),
    class_id: int | None = Query(default=None),
    subject_id: int | None = Query(default=None),
    verification_status: str | None = Query(default=None),
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> list[BlueprintResponse]:
    stmt = select(ExaminationBlueprint).options(
        selectinload(ExaminationBlueprint.board),
        selectinload(ExaminationBlueprint.school_class),
        selectinload(ExaminationBlueprint.subject),
        selectinload(ExaminationBlueprint.syllabus),
        selectinload(ExaminationBlueprint.sections),
    )
    if board_id is not None:
        stmt = stmt.where(ExaminationBlueprint.board_id == board_id)
    if class_id is not None:
        stmt = stmt.where(ExaminationBlueprint.class_id == class_id)
    if subject_id is not None:
        stmt = stmt.where(ExaminationBlueprint.subject_id == subject_id)
    if verification_status:
        stmt = stmt.where(ExaminationBlueprint.verification_status == verification_status)
    stmt = stmt.order_by(ExaminationBlueprint.created_at.desc())
    return [_serialize_blueprint(bp) for bp in db.scalars(stmt).all()]


@router.post(
    "/api/admin/blueprints",
    response_model=BlueprintResponse,
    status_code=status.HTTP_201_CREATED,
)
def admin_create_blueprint(
    payload: BlueprintCreateRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> BlueprintResponse:
    ensure_hierarchy_valid(db, payload.board_id, payload.class_id, payload.subject_id)
    _validate_linked_syllabus(
        db, payload.syllabus_id, payload.board_id, payload.class_id, payload.subject_id
    )

    bp = ExaminationBlueprint(
        board_id=payload.board_id,
        class_id=payload.class_id,
        subject_id=payload.subject_id,
        syllabus_id=payload.syllabus_id,
        name=payload.name,
        exam_type=payload.exam_type,
        academic_year=payload.academic_year,
        total_marks=payload.total_marks,
        duration_minutes=payload.duration_minutes,
        is_official=payload.is_official,
        verification_status="draft",
        source_name=payload.source_name,
        source_url=payload.source_url,
        license_type=payload.license_type,
        instructions=payload.instructions,
        difficulty_distribution=payload.difficulty_distribution,
        competency_distribution=payload.competency_distribution,
        chapter_constraints=(
            [c.model_dump() for c in payload.chapter_constraints]
            if payload.chapter_constraints is not None
            else None
        ),
        is_active=True,
        created_by_id=admin.id,
    )
    db.add(bp)
    db.flush()

    for idx, section_in in enumerate(payload.sections):
        db.add(
            BlueprintSection(
                blueprint_id=bp.id,
                section_code=section_in.section_code,
                title=section_in.title,
                question_type=section_in.question_type,
                total_questions=section_in.total_questions,
                questions_to_answer=section_in.questions_to_answer,
                marks_per_question=section_in.marks_per_question,
                has_internal_choice=section_in.has_internal_choice,
                is_compulsory=section_in.is_compulsory,
                instructions=section_in.instructions,
                order_index=section_in.order_index or idx,
            )
        )

    db.commit()
    return _serialize_blueprint(_load_blueprint(db, bp.id))


@router.patch("/api/admin/blueprints/{blueprint_id}", response_model=BlueprintResponse)
def admin_update_blueprint(
    blueprint_id: int,
    payload: BlueprintUpdateRequest,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> BlueprintResponse:
    bp = _load_blueprint(db, blueprint_id)
    data = payload.model_dump(exclude_unset=True)

    if "syllabus_id" in data:
        _validate_linked_syllabus(
            db, data["syllabus_id"], bp.board_id, bp.class_id, bp.subject_id
        )

    if "difficulty_distribution" in data:
        try:
            _validate_percentage_dict("difficulty_distribution", data["difficulty_distribution"])
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    if "competency_distribution" in data:
        try:
            _validate_percentage_dict("competency_distribution", data["competency_distribution"])
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    new_sections = data.pop("sections", None)
    if "chapter_constraints" in data and data["chapter_constraints"] is not None:
        data["chapter_constraints"] = [
            c.model_dump() if hasattr(c, "model_dump") else c
            for c in data["chapter_constraints"]
        ]

    for key, value in data.items():
        setattr(bp, key, value)

    if new_sections is not None:
        if not payload.sections:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Blueprint must have at least one section.",
            )
        bp.sections.clear()
        db.flush()
        for idx, section_in in enumerate(payload.sections):
            bp.sections.append(
                BlueprintSection(
                    section_code=section_in.section_code,
                    title=section_in.title,
                    question_type=section_in.question_type,
                    total_questions=section_in.total_questions,
                    questions_to_answer=section_in.questions_to_answer,
                    marks_per_question=section_in.marks_per_question,
                    has_internal_choice=section_in.has_internal_choice,
                    is_compulsory=section_in.is_compulsory,
                    instructions=section_in.instructions,
                    order_index=section_in.order_index or idx,
                )
            )

    computed_marks = sum(s.questions_to_answer * s.marks_per_question for s in bp.sections)
    if computed_marks != bp.total_marks:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Section marks sum to {computed_marks}, which does not match "
                f"total_marks ({bp.total_marks})."
            ),
        )

    db.add(bp)
    db.commit()
    sync_subject_readiness(db, bp.subject_id)
    return _serialize_blueprint(_load_blueprint(db, blueprint_id))


@router.post("/api/admin/blueprints/{blueprint_id}/verify", response_model=BlueprintResponse)
def admin_verify_blueprint(
    blueprint_id: int,
    payload: VerifyStatusRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> BlueprintResponse:
    bp = _load_blueprint(db, blueprint_id)

    if payload.status == "verified":
        computed_marks = sum(s.questions_to_answer * s.marks_per_question for s in bp.sections)
        if not bp.sections or computed_marks != bp.total_marks:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot verify blueprint unless section marks sum exactly to total_marks.",
            )
        if bp.is_official and not (bp.source_name and bp.source_name.strip()):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Official blueprint must specify a source_name before verification.",
            )
        bp.verified_by_id = admin.id
        bp.verified_at = datetime.now(timezone.utc)
    else:
        bp.verified_by_id = None
        bp.verified_at = None

    bp.verification_status = payload.status
    db.add(bp)
    db.commit()
    sync_subject_readiness(db, bp.subject_id)
    return _serialize_blueprint(_load_blueprint(db, blueprint_id))


@router.delete("/api/admin/blueprints/{blueprint_id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete_blueprint(
    blueprint_id: int,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> None:
    bp = db.get(ExaminationBlueprint, blueprint_id)
    if bp is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Blueprint not found.")
    subject_id = bp.subject_id
    db.delete(bp)
    db.commit()
    sync_subject_readiness(db, subject_id)
