"""Syllabus, chapter, and concept routes (student read + admin management)."""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.api.deps import require_admin
from app.db.session import get_db
from app.models.syllabus import Chapter, Concept, Syllabus
from app.models.user import User
from app.schemas.syllabus import (
    ChapterCreateRequest,
    ChapterResponse,
    ChapterUpdateRequest,
    ConceptCreateRequest,
    ConceptResponse,
    SyllabusCreateRequest,
    SyllabusDetailResponse,
    SyllabusSummaryResponse,
    SyllabusUpdateRequest,
    VerifyStatusRequest,
)
from app.services.curriculum_sync import ensure_hierarchy_valid, sync_subject_readiness
from app.services.syllabus_sync import reconcile_questions_with_syllabus

router = APIRouter(tags=["Syllabuses & Chapters"])


def _serialize_syllabus_summary(syllabus: Syllabus) -> SyllabusSummaryResponse:
    chapters = syllabus.chapters or []
    active_chapters = [c for c in chapters if not c.is_deleted_from_syllabus]
    concept_count = sum(len(c.concepts) for c in chapters)
    return SyllabusSummaryResponse(
        id=syllabus.id,
        board_id=syllabus.board_id,
        class_id=syllabus.class_id,
        subject_id=syllabus.subject_id,
        board_name=syllabus.board.name if syllabus.board else None,
        class_name=syllabus.school_class.name if syllabus.school_class else None,
        subject_name=syllabus.subject.name if syllabus.subject else None,
        title=syllabus.title,
        academic_year=syllabus.academic_year,
        version=syllabus.version,
        source_name=syllabus.source_name,
        source_url=syllabus.source_url,
        license_type=syllabus.license_type,
        notes=syllabus.notes,
        verification_status=syllabus.verification_status,
        is_active=syllabus.is_active,
        chapter_count=len(chapters),
        active_chapter_count=len(active_chapters),
        concept_count=concept_count,
        verified_at=syllabus.verified_at,
        created_at=syllabus.created_at,
    )


def _serialize_syllabus_detail(syllabus: Syllabus) -> SyllabusDetailResponse:
    base = _serialize_syllabus_summary(syllabus)
    return SyllabusDetailResponse(
        **base.model_dump(),
        chapters=[ChapterResponse.model_validate(c) for c in syllabus.chapters],
    )


def _load_syllabus(db: Session, syllabus_id: int) -> Syllabus:
    stmt = (
        select(Syllabus)
        .options(
            selectinload(Syllabus.board),
            selectinload(Syllabus.school_class),
            selectinload(Syllabus.subject),
            selectinload(Syllabus.chapters).selectinload(Chapter.concepts),
        )
        .where(Syllabus.id == syllabus_id)
    )
    syllabus = db.scalar(stmt)
    if syllabus is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Syllabus not found.",
        )
    return syllabus


# ---------------------------------------------------------------------------
# Public / Student Read Endpoints (strictly verified + active only)
# ---------------------------------------------------------------------------
@router.get("/api/syllabuses", response_model=list[SyllabusSummaryResponse])
def list_verified_syllabuses(
    board_id: int | None = Query(default=None),
    class_id: int | None = Query(default=None),
    subject_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
) -> list[SyllabusSummaryResponse]:
    stmt = (
        select(Syllabus)
        .options(
            selectinload(Syllabus.board),
            selectinload(Syllabus.school_class),
            selectinload(Syllabus.subject),
            selectinload(Syllabus.chapters).selectinload(Chapter.concepts),
        )
        .where(
            Syllabus.verification_status == "verified",
            Syllabus.is_active.is_(True),
        )
    )
    if board_id is not None:
        stmt = stmt.where(Syllabus.board_id == board_id)
    if class_id is not None:
        stmt = stmt.where(Syllabus.class_id == class_id)
    if subject_id is not None:
        stmt = stmt.where(Syllabus.subject_id == subject_id)
    stmt = stmt.order_by(Syllabus.academic_year.desc(), Syllabus.created_at.desc())
    return [_serialize_syllabus_summary(s) for s in db.scalars(stmt).all()]


@router.get("/api/syllabuses/{syllabus_id}", response_model=SyllabusDetailResponse)
def get_verified_syllabus_detail(
    syllabus_id: int,
    db: Session = Depends(get_db),
) -> SyllabusDetailResponse:
    syllabus = _load_syllabus(db, syllabus_id)
    if syllabus.verification_status != "verified" or not syllabus.is_active:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Verified syllabus not found.",
        )
    return _serialize_syllabus_detail(syllabus)


# ---------------------------------------------------------------------------
# Admin Endpoints (all verification states)
# ---------------------------------------------------------------------------
@router.get("/api/admin/syllabuses", response_model=list[SyllabusSummaryResponse])
def admin_list_syllabuses(
    board_id: int | None = Query(default=None),
    class_id: int | None = Query(default=None),
    subject_id: int | None = Query(default=None),
    verification_status: str | None = Query(default=None),
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> list[SyllabusSummaryResponse]:
    stmt = select(Syllabus).options(
        selectinload(Syllabus.board),
        selectinload(Syllabus.school_class),
        selectinload(Syllabus.subject),
        selectinload(Syllabus.chapters).selectinload(Chapter.concepts),
    )
    if board_id is not None:
        stmt = stmt.where(Syllabus.board_id == board_id)
    if class_id is not None:
        stmt = stmt.where(Syllabus.class_id == class_id)
    if subject_id is not None:
        stmt = stmt.where(Syllabus.subject_id == subject_id)
    if verification_status:
        stmt = stmt.where(Syllabus.verification_status == verification_status)
    stmt = stmt.order_by(Syllabus.created_at.desc())
    return [_serialize_syllabus_summary(s) for s in db.scalars(stmt).all()]


@router.get("/api/admin/syllabuses/{syllabus_id}", response_model=SyllabusDetailResponse)
def admin_get_syllabus_detail(
    syllabus_id: int,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> SyllabusDetailResponse:
    return _serialize_syllabus_detail(_load_syllabus(db, syllabus_id))


def _create_syllabus_with_children(
    db: Session,
    payload: SyllabusCreateRequest,
    admin: User,
) -> Syllabus:
    ensure_hierarchy_valid(db, payload.board_id, payload.class_id, payload.subject_id)

    chapter_numbers = [ch.chapter_number for ch in payload.chapters]
    if len(chapter_numbers) != len(set(chapter_numbers)):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Duplicate chapter_number values found in the syllabus payload.",
        )

    syllabus = Syllabus(
        board_id=payload.board_id,
        class_id=payload.class_id,
        subject_id=payload.subject_id,
        title=payload.title,
        academic_year=payload.academic_year,
        version=payload.version,
        source_name=payload.source_name,
        source_url=payload.source_url,
        license_type=payload.license_type,
        notes=payload.notes,
        verification_status="draft",
        is_active=True,
        created_by_id=admin.id,
    )
    db.add(syllabus)
    db.flush()

    for idx, ch_in in enumerate(payload.chapters):
        chapter = Chapter(
            syllabus_id=syllabus.id,
            chapter_number=ch_in.chapter_number,
            name=ch_in.name,
            description=ch_in.description,
            is_deleted_from_syllabus=ch_in.is_deleted_from_syllabus,
            weightage_marks=ch_in.weightage_marks,
            order_index=ch_in.order_index or idx,
        )
        db.add(chapter)
        db.flush()

        for concept_in in ch_in.concepts:
            db.add(
                Concept(
                    chapter_id=chapter.id,
                    topic=concept_in.topic,
                    sub_topic=concept_in.sub_topic,
                    learning_objective=concept_in.learning_objective,
                    is_deleted_from_syllabus=concept_in.is_deleted_from_syllabus,
                )
            )

    db.commit()
    return _load_syllabus(db, syllabus.id)


@router.post(
    "/api/admin/syllabuses",
    response_model=SyllabusDetailResponse,
    status_code=status.HTTP_201_CREATED,
)
def admin_create_syllabus(
    payload: SyllabusCreateRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> SyllabusDetailResponse:
    syllabus = _create_syllabus_with_children(db, payload, admin)
    return _serialize_syllabus_detail(syllabus)


@router.post(
    "/api/admin/syllabuses/import-json",
    response_model=SyllabusDetailResponse,
    status_code=status.HTTP_201_CREATED,
)
def admin_import_syllabus_json(
    payload: SyllabusCreateRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> SyllabusDetailResponse:
    """Import a complete syllabus + chapters + concepts JSON structure as a draft."""
    if not payload.chapters:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Imported syllabus JSON must include at least one chapter.",
        )
    syllabus = _create_syllabus_with_children(db, payload, admin)
    return _serialize_syllabus_detail(syllabus)


@router.patch("/api/admin/syllabuses/{syllabus_id}", response_model=SyllabusDetailResponse)
def admin_update_syllabus(
    syllabus_id: int,
    payload: SyllabusUpdateRequest,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> SyllabusDetailResponse:
    syllabus = db.get(Syllabus, syllabus_id)
    if syllabus is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Syllabus not found.")

    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(syllabus, key, value)
    db.add(syllabus)
    db.commit()
    sync_subject_readiness(db, syllabus.subject_id)
    return _serialize_syllabus_detail(_load_syllabus(db, syllabus_id))


@router.post(
    "/api/admin/syllabuses/{syllabus_id}/verify",
    response_model=SyllabusDetailResponse,
)
def admin_verify_syllabus(
    syllabus_id: int,
    payload: VerifyStatusRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> SyllabusDetailResponse:
    syllabus = _load_syllabus(db, syllabus_id)
    if payload.status == "verified":
        active_chapters = [c for c in syllabus.chapters if not c.is_deleted_from_syllabus]
        if not active_chapters:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot verify a syllabus with zero active chapters.",
            )
        syllabus.verified_by_id = admin.id
        syllabus.verified_at = datetime.now(timezone.utc)
    else:
        syllabus.verified_by_id = None
        syllabus.verified_at = None

    syllabus.verification_status = payload.status
    if payload.notes is not None:
        syllabus.notes = payload.notes

    db.add(syllabus)
    db.commit()
    sync_subject_readiness(db, syllabus.subject_id)
    return _serialize_syllabus_detail(_load_syllabus(db, syllabus_id))


@router.delete("/api/admin/syllabuses/{syllabus_id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete_syllabus(
    syllabus_id: int,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> None:
    syllabus = db.get(Syllabus, syllabus_id)
    if syllabus is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Syllabus not found.")
    subject_id = syllabus.subject_id
    db.delete(syllabus)
    db.commit()
    sync_subject_readiness(db, subject_id)


# ---------------------------------------------------------------------------
# Chapters & Concepts inside a Syllabus
# ---------------------------------------------------------------------------
@router.post(
    "/api/admin/syllabuses/{syllabus_id}/chapters",
    response_model=ChapterResponse,
    status_code=status.HTTP_201_CREATED,
)
def admin_add_chapter(
    syllabus_id: int,
    payload: ChapterCreateRequest,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> ChapterResponse:
    syllabus = db.get(Syllabus, syllabus_id)
    if syllabus is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Syllabus not found.")

    dup = db.scalar(
        select(Chapter).where(
            Chapter.syllabus_id == syllabus_id,
            Chapter.chapter_number == payload.chapter_number,
        )
    )
    if dup is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Chapter {payload.chapter_number} already exists in this syllabus.",
        )

    chapter = Chapter(
        syllabus_id=syllabus_id,
        chapter_number=payload.chapter_number,
        name=payload.name,
        description=payload.description,
        is_deleted_from_syllabus=payload.is_deleted_from_syllabus,
        weightage_marks=payload.weightage_marks,
        order_index=payload.order_index or payload.chapter_number,
    )
    db.add(chapter)
    db.flush()

    for concept_in in payload.concepts:
        db.add(
            Concept(
                chapter_id=chapter.id,
                topic=concept_in.topic,
                sub_topic=concept_in.sub_topic,
                learning_objective=concept_in.learning_objective,
                is_deleted_from_syllabus=concept_in.is_deleted_from_syllabus,
            )
        )

    db.commit()
    chapter = db.scalar(
        select(Chapter).options(selectinload(Chapter.concepts)).where(Chapter.id == chapter.id)
    )
    return ChapterResponse.model_validate(chapter)


@router.patch("/api/admin/chapters/{chapter_id}", response_model=ChapterResponse)
def admin_update_chapter(
    chapter_id: int,
    payload: ChapterUpdateRequest,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> ChapterResponse:
    chapter = db.scalar(
        select(Chapter).options(selectinload(Chapter.concepts)).where(Chapter.id == chapter_id)
    )
    if chapter is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Chapter not found.")

    data = payload.model_dump(exclude_unset=True)
    if "chapter_number" in data and data["chapter_number"] != chapter.chapter_number:
        dup = db.scalar(
            select(Chapter).where(
                Chapter.syllabus_id == chapter.syllabus_id,
                Chapter.chapter_number == data["chapter_number"],
            )
        )
        if dup is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Chapter {data['chapter_number']} already exists in this syllabus.",
            )

    for key, value in data.items():
        setattr(chapter, key, value)
    db.add(chapter)
    db.commit()
    db.refresh(chapter)
    return ChapterResponse.model_validate(chapter)


@router.delete("/api/admin/chapters/{chapter_id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete_chapter(
    chapter_id: int,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> None:
    chapter = db.get(Chapter, chapter_id)
    if chapter is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Chapter not found.")
    db.delete(chapter)
    db.commit()


@router.post(
    "/api/admin/chapters/{chapter_id}/concepts",
    response_model=ConceptResponse,
    status_code=status.HTTP_201_CREATED,
)
def admin_add_concept(
    chapter_id: int,
    payload: ConceptCreateRequest,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> ConceptResponse:
    chapter = db.get(Chapter, chapter_id)
    if chapter is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Chapter not found.")
    concept = Concept(chapter_id=chapter_id, **payload.model_dump())
    db.add(concept)
    db.commit()
    db.refresh(concept)
    return ConceptResponse.model_validate(concept)


@router.delete("/api/admin/concepts/{concept_id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete_concept(
    concept_id: int,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> None:
    concept = db.get(Concept, concept_id)
    if concept is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Concept not found.")
    db.delete(concept)
    db.commit()


@router.post("/api/admin/syllabuses/{syllabus_id}/reconcile-questions")
async def admin_reconcile_syllabus_questions(
    syllabus_id: int,
    remove_out_of_syllabus: bool = Form(False),
    textbook_pdf: UploadFile | None = File(None),
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    """Re-classify existing PYQs against the newest syllabus & optional textbook PDF."""
    syllabus = _load_syllabus(db, syllabus_id)
    textbook_bytes = await textbook_pdf.read() if textbook_pdf is not None else None
    return reconcile_questions_with_syllabus(
        db=db,
        syllabus=syllabus,
        textbook_bytes=textbook_bytes,
        remove_out_of_syllabus=remove_out_of_syllabus,
    )
