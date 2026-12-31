"""PYQ library upload, PyMuPDF extraction, AI classification, and admin review queue routes."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.api.deps import get_current_user, require_admin
from app.core.config import DATA_DIR
from app.db.session import get_db
from app.models.pyq import ExtractedQuestion, PreviousYearPaper
from app.models.syllabus import Chapter, Syllabus
from app.models.user import User
from app.schemas.pyq import (
    AnalyzePaperResponse,
    BulkReviewRequest,
    ExtractedQuestionCreateRequest,
    ExtractedQuestionResponse,
    ExtractedQuestionUpdateRequest,
    PyqPaperDetailResponse,
    PyqPaperResponse,
)
from app.schemas.syllabus import VerifyStatusRequest
from app.services.curriculum_sync import ensure_hierarchy_valid, sync_subject_readiness
from app.services.pdf_analyzer import analyze_pdf_paper

router = APIRouter(tags=["PYQ Library & Review"])

PYQ_STORAGE_DIR = DATA_DIR / "pyq_uploads"
MAX_UPLOAD_BYTES = 25 * 1024 * 1024  # 25 MB safety cap
ALLOWED_LICENSES = {"official_public", "open_license", "licensed", "private_upload"}
ALLOWED_DOC_KINDS = {"question_paper", "marking_scheme"}
ALLOWED_IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp"}


def _convert_upload_to_pdf_bytes(orig_name: str, content: bytes) -> tuple[bytes, int]:
    """Validate PDF or convert an uploaded photo (.jpg/.png/.webp) into a 1-page PDF."""
    ext = Path(orig_name).suffix.lower()
    if ext == ".pdf":
        if not content.startswith(b"%PDF"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="File content is not a valid PDF document.",
            )
        pdf_bytes = content
    elif ext in ALLOWED_IMAGE_EXTS:
        try:
            import pymupdf

            with pymupdf.open(stream=content, filetype=ext.lstrip(".")) as img_doc:
                pdf_bytes = img_doc.convert_to_pdf()
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Uploaded image could not be opened or converted to PDF.",
            ) from exc
    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only PDF or image files (.jpg, .jpeg, .png, .webp) are accepted.",
        )

    page_count = 0
    try:
        import pymupdf

        with pymupdf.open(stream=pdf_bytes, filetype="pdf") as doc:
            page_count = len(doc)
    except Exception:
        page_count = 0
    return pdf_bytes, page_count


async def _save_uploaded_paper(
    *,
    file: UploadFile,
    board_id: int,
    class_id: int,
    subject_id: int,
    title: str,
    academic_year: str,
    exam_type: str,
    document_kind: str,
    source_name: str,
    source_url: str | None,
    license_type: str,
    syllabus_id: int | None,
    linked_question_paper_id: int | None,
    uploader: User,
    db: Session,
) -> PyqPaperResponse:
    ensure_hierarchy_valid(db, board_id, class_id, subject_id)
    if license_type not in ALLOWED_LICENSES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid license_type. Allowed: {sorted(ALLOWED_LICENSES)}",
        )
    if document_kind not in ALLOWED_DOC_KINDS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid document_kind. Allowed: {sorted(ALLOWED_DOC_KINDS)}",
        )

    orig_name = (file.filename or "document.pdf").strip()
    content = await file.read()
    if not content:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )
    if len(content) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Uploaded file exceeds the 25 MB limit.",
        )

    pdf_bytes, page_count = _convert_upload_to_pdf_bytes(orig_name, content)
    PYQ_STORAGE_DIR.mkdir(parents=True, exist_ok=True)
    stored_filename = f"{uuid.uuid4().hex}.pdf"
    (PYQ_STORAGE_DIR / stored_filename).write_bytes(pdf_bytes)

    paper = PreviousYearPaper(
        board_id=board_id,
        class_id=class_id,
        subject_id=subject_id,
        syllabus_id=syllabus_id,
        title=title.strip(),
        academic_year=academic_year.strip(),
        exam_type=exam_type.strip(),
        document_kind=document_kind,
        linked_question_paper_id=linked_question_paper_id,
        original_filename=orig_name,
        stored_filename=stored_filename,
        file_size_bytes=len(pdf_bytes),
        page_count=page_count,
        source_name=source_name.strip(),
        source_url=(source_url.strip() if source_url else None),
        license_type=license_type,
        extraction_method="pending",
        extraction_status="uploaded",
        verification_status="draft",
        uploaded_by_id=uploader.id,
    )
    db.add(paper)
    db.commit()
    return _serialize_paper(_load_paper(db, paper.id))


def _run_paper_analysis(
    paper: PreviousYearPaper, replace_pending: bool, db: Session
) -> AnalyzePaperResponse:
    pdf_path = PYQ_STORAGE_DIR / paper.stored_filename
    if not pdf_path.exists():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Stored PDF file is missing on disk.",
        )

    chapter_catalog = _build_chapter_catalog(db, paper)
    try:
        extraction, drafts, engine_used, warning = analyze_pdf_paper(
            pdf_path=pdf_path,
            board_name=paper.board.name if paper.board else "",
            class_name=paper.school_class.name if paper.school_class else "",
            subject_name=paper.subject.name if paper.subject else "",
            academic_year=paper.academic_year,
            chapter_catalog=chapter_catalog,
        )
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(exc),
        ) from exc

    if replace_pending:
        for existing_q in list(paper.extracted_questions):
            if existing_q.verification_status == "pending_review":
                db.delete(existing_q)
        db.flush()

    paper.page_count = extraction.page_count
    paper.is_scanned = extraction.is_scanned
    paper.scanned_pages_count = extraction.scanned_pages_count
    paper.ocr_required = extraction.ocr_required
    paper.extraction_method = extraction.extraction_method
    paper.extraction_notes = warning or extraction.notes
    paper.raw_extracted_text = extraction.full_text or None
    paper.extraction_status = "classified" if drafts else "extracted"

    for draft in drafts:
        db.add(
            ExtractedQuestion(
                paper_id=paper.id,
                board_id=paper.board_id,
                class_id=paper.class_id,
                subject_id=paper.subject_id,
                academic_year=paper.academic_year,
                section_code=draft.section_code,
                question_number=draft.question_number,
                parent_question_number=draft.parent_question_number,
                question_text=draft.question_text,
                options_json=draft.options_json,
                question_type=draft.question_type,
                marks=draft.marks,
                chapter_id=draft.chapter_id,
                chapter_name=draft.chapter_name,
                topic=draft.topic,
                sub_topic=draft.sub_topic,
                difficulty=draft.difficulty,
                competency=draft.competency,
                answer_text=draft.answer_text,
                source_page=draft.source_page,
                ai_confidence=draft.ai_confidence,
                classification_source=draft.classification_source,
                verification_status="pending_review",
            )
        )

    db.add(paper)
    db.commit()
    refreshed = _load_paper(db, paper.id)
    return AnalyzePaperResponse(
        paper=_serialize_paper(refreshed),
        extracted_count=len(drafts),
        extraction_method=extraction.extraction_method,
        classification_engine=engine_used,
        warning=warning,
    )


def _serialize_paper(paper: PreviousYearPaper) -> PyqPaperResponse:
    questions = paper.extracted_questions or []
    approved = sum(1 for q in questions if q.verification_status == "approved")
    pending = sum(1 for q in questions if q.verification_status == "pending_review")
    return PyqPaperResponse(
        id=paper.id,
        board_id=paper.board_id,
        class_id=paper.class_id,
        subject_id=paper.subject_id,
        syllabus_id=paper.syllabus_id,
        board_name=paper.board.name if paper.board else None,
        class_name=paper.school_class.name if paper.school_class else None,
        subject_name=paper.subject.name if paper.subject else None,
        title=paper.title,
        academic_year=paper.academic_year,
        exam_type=paper.exam_type,
        document_kind=paper.document_kind,
        linked_question_paper_id=paper.linked_question_paper_id,
        original_filename=paper.original_filename,
        file_size_bytes=paper.file_size_bytes,
        page_count=paper.page_count,
        source_name=paper.source_name,
        source_url=paper.source_url,
        license_type=paper.license_type,
        is_scanned=paper.is_scanned,
        scanned_pages_count=paper.scanned_pages_count,
        ocr_required=paper.ocr_required,
        extraction_method=paper.extraction_method,
        extraction_status=paper.extraction_status,
        extraction_notes=paper.extraction_notes,
        verification_status=paper.verification_status,
        question_count=len(questions),
        approved_question_count=approved,
        pending_question_count=pending,
        verified_at=paper.verified_at,
        created_at=paper.created_at,
    )


def _serialize_paper_detail(
    paper: PreviousYearPaper,
    approved_only: bool = False,
) -> PyqPaperDetailResponse:
    base = _serialize_paper(paper)
    questions = paper.extracted_questions or []
    if approved_only:
        questions = [q for q in questions if q.verification_status == "approved"]
    return PyqPaperDetailResponse(
        **base.model_dump(),
        raw_extracted_text=None if approved_only else paper.raw_extracted_text,
        extracted_questions=[
            ExtractedQuestionResponse.model_validate(q) for q in questions
        ],
    )


def _load_paper(db: Session, paper_id: int) -> PreviousYearPaper:
    stmt = (
        select(PreviousYearPaper)
        .options(
            selectinload(PreviousYearPaper.board),
            selectinload(PreviousYearPaper.school_class),
            selectinload(PreviousYearPaper.subject),
            selectinload(PreviousYearPaper.extracted_questions),
        )
        .where(PreviousYearPaper.id == paper_id)
    )
    paper = db.scalar(stmt)
    if paper is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Previous-year paper not found.",
        )
    return paper


def _build_chapter_catalog(db: Session, paper: PreviousYearPaper) -> list[dict[str, Any]]:
    """Load active chapters strictly from the matching board/class/subject verified syllabus."""
    syllabus: Syllabus | None = None
    if paper.syllabus_id is not None:
        syllabus = db.scalar(
            select(Syllabus)
            .options(selectinload(Syllabus.chapters).selectinload(Chapter.concepts))
            .where(Syllabus.id == paper.syllabus_id)
        )
    if syllabus is None:
        syllabus = db.scalar(
            select(Syllabus)
            .options(selectinload(Syllabus.chapters).selectinload(Chapter.concepts))
            .where(
                Syllabus.board_id == paper.board_id,
                Syllabus.class_id == paper.class_id,
                Syllabus.subject_id == paper.subject_id,
                Syllabus.verification_status == "verified",
                Syllabus.is_active.is_(True),
            )
            .order_by(Syllabus.academic_year.desc(), Syllabus.created_at.desc())
        )
    if syllabus is None:
        return []

    catalog: list[dict[str, Any]] = []
    for ch in syllabus.chapters:
        if ch.is_deleted_from_syllabus:
            continue
        topics: list[str] = []
        for c in ch.concepts:
            if c.is_deleted_from_syllabus:
                continue
            topics.append(c.topic)
            if c.sub_topic:
                topics.append(c.sub_topic)
        catalog.append({"id": ch.id, "name": ch.name, "topics": topics})
    return catalog


# ---------------------------------------------------------------------------
# Student / Authenticated PYQ Library Read Endpoints
# ---------------------------------------------------------------------------
@router.get("/api/pyq/papers", response_model=list[PyqPaperResponse])
def list_library_papers(
    board_id: int | None = Query(default=None),
    class_id: int | None = Query(default=None),
    subject_id: int | None = Query(default=None),
    academic_year: str | None = Query(default=None),
    exam_type: str | None = Query(default=None),
    search: str | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[PyqPaperResponse]:
    """Return verified non-private PYQ papers (plus private uploads owned by the user)."""
    stmt = select(PreviousYearPaper).options(
        selectinload(PreviousYearPaper.board),
        selectinload(PreviousYearPaper.school_class),
        selectinload(PreviousYearPaper.subject),
        selectinload(PreviousYearPaper.extracted_questions),
    )

    if current_user.role != "admin":
        stmt = stmt.where(
            (
                (PreviousYearPaper.verification_status == "verified")
                & (PreviousYearPaper.license_type != "private_upload")
            )
            | (PreviousYearPaper.uploaded_by_id == current_user.id)
        )

    if board_id is not None:
        stmt = stmt.where(PreviousYearPaper.board_id == board_id)
    if class_id is not None:
        stmt = stmt.where(PreviousYearPaper.class_id == class_id)
    if subject_id is not None:
        stmt = stmt.where(PreviousYearPaper.subject_id == subject_id)
    if academic_year:
        stmt = stmt.where(PreviousYearPaper.academic_year == academic_year)
    if exam_type:
        stmt = stmt.where(PreviousYearPaper.exam_type == exam_type)
    if search:
        pattern = f"%{search.strip()}%"
        stmt = stmt.where(
            PreviousYearPaper.title.ilike(pattern)
            | PreviousYearPaper.source_name.ilike(pattern)
        )

    stmt = stmt.order_by(
        PreviousYearPaper.academic_year.desc(), PreviousYearPaper.created_at.desc()
    )
    return [_serialize_paper(p) for p in db.scalars(stmt).all()]


@router.get("/api/pyq/papers/{paper_id}", response_model=PyqPaperDetailResponse)
def get_library_paper_detail(
    paper_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PyqPaperDetailResponse:
    paper = _load_paper(db, paper_id)
    is_owner = paper.uploaded_by_id == current_user.id
    if current_user.role != "admin" and not is_owner:
        if paper.verification_status != "verified" or paper.license_type == "private_upload":
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Question paper not available.",
            )
    approved_only = current_user.role != "admin" and not is_owner
    return _serialize_paper_detail(paper, approved_only=approved_only)


@router.get("/api/pyq/papers/{paper_id}/file")
def download_library_paper_pdf(
    paper_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> FileResponse:
    paper = db.get(PreviousYearPaper, paper_id)
    if paper is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Paper not found.")

    is_owner = paper.uploaded_by_id == current_user.id
    if current_user.role != "admin" and not is_owner:
        if paper.verification_status != "verified" or paper.license_type == "private_upload":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to view this document.",
            )

    file_path = PYQ_STORAGE_DIR / paper.stored_filename
    if not file_path.exists():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Stored PDF file not found on disk.",
        )
    return FileResponse(
        path=file_path,
        media_type="application/pdf",
        filename=paper.original_filename,
    )


@router.post(
    "/api/pyq/upload",
    response_model=PyqPaperResponse,
    status_code=status.HTTP_201_CREATED,
)
async def student_upload_private_paper(
    file: UploadFile = File(...),
    board_id: int = Form(...),
    class_id: int = Form(...),
    subject_id: int = Form(...),
    title: str = Form(...),
    academic_year: str = Form(...),
    exam_type: str = Form("practice_paper"),
    syllabus_id: int | None = Form(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PyqPaperResponse:
    """Allow students to upload their own PDF or photo question paper privately."""
    return await _save_uploaded_paper(
        file=file,
        board_id=board_id,
        class_id=class_id,
        subject_id=subject_id,
        title=title,
        academic_year=academic_year,
        exam_type=exam_type,
        document_kind="question_paper",
        source_name=f"Student Private Upload ({current_user.full_name})",
        source_url=None,
        license_type="private_upload",
        syllabus_id=syllabus_id,
        linked_question_paper_id=None,
        uploader=current_user,
        db=db,
    )


@router.post("/api/pyq/papers/{paper_id}/analyze", response_model=AnalyzePaperResponse)
def student_analyze_private_paper(
    paper_id: int,
    replace_pending: bool = Query(default=True),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AnalyzePaperResponse:
    """Analyze and classify a student's own uploaded PDF/photo against their syllabus."""
    paper = _load_paper(db, paper_id)
    if current_user.role != "admin" and paper.uploaded_by_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only analyze your own uploaded papers.",
        )
    return _run_paper_analysis(paper, replace_pending, db)


# ---------------------------------------------------------------------------
# Admin Upload, Extraction, Classification & Review Queue
# ---------------------------------------------------------------------------
@router.get("/api/admin/pyq/papers", response_model=list[PyqPaperResponse])
def admin_list_papers(
    board_id: int | None = Query(default=None),
    class_id: int | None = Query(default=None),
    subject_id: int | None = Query(default=None),
    verification_status: str | None = Query(default=None),
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> list[PyqPaperResponse]:
    stmt = select(PreviousYearPaper).options(
        selectinload(PreviousYearPaper.board),
        selectinload(PreviousYearPaper.school_class),
        selectinload(PreviousYearPaper.subject),
        selectinload(PreviousYearPaper.extracted_questions),
    )
    if board_id is not None:
        stmt = stmt.where(PreviousYearPaper.board_id == board_id)
    if class_id is not None:
        stmt = stmt.where(PreviousYearPaper.class_id == class_id)
    if subject_id is not None:
        stmt = stmt.where(PreviousYearPaper.subject_id == subject_id)
    if verification_status:
        stmt = stmt.where(PreviousYearPaper.verification_status == verification_status)
    stmt = stmt.order_by(PreviousYearPaper.created_at.desc())
    return [_serialize_paper(p) for p in db.scalars(stmt).all()]


@router.get("/api/admin/pyq/papers/{paper_id}", response_model=PyqPaperDetailResponse)
def admin_get_paper_detail(
    paper_id: int,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> PyqPaperDetailResponse:
    return _serialize_paper_detail(_load_paper(db, paper_id), approved_only=False)


@router.post(
    "/api/admin/pyq/upload",
    response_model=PyqPaperResponse,
    status_code=status.HTTP_201_CREATED,
)
async def admin_upload_pyq_pdf(
    file: UploadFile = File(...),
    board_id: int = Form(...),
    class_id: int = Form(...),
    subject_id: int = Form(...),
    title: str = Form(...),
    academic_year: str = Form(...),
    exam_type: str = Form("public_exam"),
    document_kind: str = Form("question_paper"),
    source_name: str = Form(...),
    source_url: str | None = Form(None),
    license_type: str = Form("official_public"),
    syllabus_id: int | None = Form(None),
    linked_question_paper_id: int | None = Form(None),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> PyqPaperResponse:
    return await _save_uploaded_paper(
        file=file,
        board_id=board_id,
        class_id=class_id,
        subject_id=subject_id,
        title=title,
        academic_year=academic_year,
        exam_type=exam_type,
        document_kind=document_kind,
        source_name=source_name,
        source_url=source_url,
        license_type=license_type,
        syllabus_id=syllabus_id,
        linked_question_paper_id=linked_question_paper_id,
        uploader=admin,
        db=db,
    )


@router.post("/api/admin/pyq/papers/{paper_id}/analyze", response_model=AnalyzePaperResponse)
def admin_analyze_pyq_paper(
    paper_id: int,
    replace_pending: bool = Query(
        default=True,
        description="Remove previous pending_review extracted questions before re-analyzing.",
    ),
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> AnalyzePaperResponse:
    """Run PyMuPDF extraction, scanned-PDF detection, and AI/heuristic classification."""
    paper = _load_paper(db, paper_id)
    return _run_paper_analysis(paper, replace_pending, db)


@router.post("/api/admin/pyq/papers/{paper_id}/verify", response_model=PyqPaperResponse)
def admin_verify_paper(
    paper_id: int,
    payload: VerifyStatusRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> PyqPaperResponse:
    paper = _load_paper(db, paper_id)
    paper.verification_status = payload.status
    if payload.status == "verified":
        paper.verified_by_id = admin.id
        paper.verified_at = datetime.now(timezone.utc)
    else:
        paper.verified_by_id = None
        paper.verified_at = None
    db.add(paper)
    db.commit()
    sync_subject_readiness(db, paper.subject_id)
    return _serialize_paper(_load_paper(db, paper.id))


@router.delete("/api/admin/pyq/papers/{paper_id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete_paper(
    paper_id: int,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> None:
    paper = db.get(PreviousYearPaper, paper_id)
    if paper is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Paper not found.")

    subject_id = paper.subject_id
    stored_path = PYQ_STORAGE_DIR / paper.stored_filename
    db.delete(paper)
    db.commit()

    if stored_path.exists():
        stored_path.unlink(missing_ok=True)
    sync_subject_readiness(db, subject_id)


# ---------------------------------------------------------------------------
# Extracted Question Review / Edit / Approve / Reject Queue
# ---------------------------------------------------------------------------
@router.post(
    "/api/admin/pyq/papers/{paper_id}/questions",
    response_model=ExtractedQuestionResponse,
    status_code=status.HTTP_201_CREATED,
)
def admin_add_manual_question(
    paper_id: int,
    payload: ExtractedQuestionCreateRequest,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> ExtractedQuestionResponse:
    """Allow admins to manually add questions (e.g., from a scanned PDF page)."""
    paper = db.get(PreviousYearPaper, paper_id)
    if paper is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Paper not found.")

    chapter_name = payload.chapter_name
    if payload.chapter_id is not None:
        ch = db.get(Chapter, payload.chapter_id)
        if ch is not None and not chapter_name:
            chapter_name = ch.name

    q = ExtractedQuestion(
        paper_id=paper.id,
        board_id=paper.board_id,
        class_id=paper.class_id,
        subject_id=paper.subject_id,
        academic_year=paper.academic_year,
        section_code=payload.section_code,
        question_number=payload.question_number,
        parent_question_number=payload.parent_question_number,
        question_text=payload.question_text,
        options_json=payload.options_json,
        question_type=payload.question_type,
        marks=payload.marks,
        chapter_id=payload.chapter_id,
        chapter_name=chapter_name,
        topic=payload.topic,
        sub_topic=payload.sub_topic,
        difficulty=payload.difficulty,
        competency=payload.competency,
        answer_text=payload.answer_text,
        source_page=payload.source_page,
        classification_source="human_edited",
        verification_status="pending_review",
    )
    db.add(q)
    db.commit()
    db.refresh(q)
    return ExtractedQuestionResponse.model_validate(q)


@router.patch(
    "/api/admin/pyq/questions/{question_id}",
    response_model=ExtractedQuestionResponse,
)
def admin_update_extracted_question(
    question_id: int,
    payload: ExtractedQuestionUpdateRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> ExtractedQuestionResponse:
    q = db.get(ExtractedQuestion, question_id)
    if q is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Question not found.")

    data = payload.model_dump(exclude_unset=True)
    if "chapter_id" in data and data["chapter_id"] is not None:
        ch = db.get(Chapter, data["chapter_id"])
        if ch is not None and "chapter_name" not in data:
            data["chapter_name"] = ch.name

    for key, value in data.items():
        setattr(q, key, value)

    # Mark human edits and reviewer timestamps accurately
    if set(data.keys()) - {"verification_status", "review_notes"}:
        q.classification_source = "human_edited"
    if "verification_status" in data:
        q.reviewed_by_id = admin.id
        q.reviewed_at = datetime.now(timezone.utc)

    db.add(q)
    db.commit()
    db.refresh(q)
    return ExtractedQuestionResponse.model_validate(q)


@router.post("/api/admin/pyq/questions/bulk-review")
def admin_bulk_review_questions(
    payload: BulkReviewRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict[str, int]:
    now = datetime.now(timezone.utc)
    updated = 0
    for q_id in payload.question_ids:
        q = db.get(ExtractedQuestion, q_id)
        if q is None:
            continue
        q.verification_status = payload.verification_status
        q.reviewed_by_id = admin.id
        q.reviewed_at = now
        db.add(q)
        updated += 1
    db.commit()
    return {"updated_count": updated}


@router.delete(
    "/api/admin/pyq/questions/{question_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def admin_delete_extracted_question(
    question_id: int,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> None:
    q = db.get(ExtractedQuestion, question_id)
    if q is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Question not found.")
    db.delete(q)
    db.commit()
