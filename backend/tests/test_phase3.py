"""Automated tests for Phase 3 PDF upload, PyMuPDF extraction, OCR detection, and review queue.

All PDFs created here are minimal in-memory demonstration test fixtures — never official PYQs.
"""

from pathlib import Path

import fitz  # PyMuPDF
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

from app.api.routes import pyq as pyq_routes
from app.core.security import hash_password
from app.db.base import Base
from app.db.seed import seed_initial_metadata
from app.db.session import get_db
from app.models.user import User
from main import app

TEST_DB_PATH = Path(__file__).resolve().parent / "test_phase3.db"
TEST_UPLOAD_DIR = Path(__file__).resolve().parent / "test_pyq_uploads"


def _make_text_pdf_bytes() -> bytes:
    """Create a real text-selectable demonstration PDF using PyMuPDF."""
    doc = fitz.open()
    page = doc.new_page()
    sample_text = (
        "PART - I\n"
        "1. Which law relates voltage and current in electricity? [1]\n"
        "(a) Newton's Law\n"
        "(b) Ohm's Law\n"
        "(c) Boyle's Law\n"
        "(d) Snell's Law\n\n"
        "PART - II\n"
        "2. Calculate the resistance when voltage is 12V and current is 2A. [2]\n"
        "3. Define focal length of a convex lens in optics. (2)\n"
    )
    page.insert_text((72, 72), sample_text, fontsize=11)
    pdf_bytes = doc.tobytes()
    doc.close()
    return pdf_bytes


def _make_scanned_pdf_bytes() -> bytes:
    """Create a blank/image-only PDF with zero selectable text to trigger OCR detection."""
    doc = fitz.open()
    doc.new_page()
    pdf_bytes = doc.tobytes()
    doc.close()
    return pdf_bytes


@pytest.fixture(scope="module")
def client():
    if TEST_DB_PATH.exists():
        TEST_DB_PATH.unlink()
    if TEST_UPLOAD_DIR.exists():
        for f in TEST_UPLOAD_DIR.glob("*"):
            f.unlink(missing_ok=True)

    original_storage = pyq_routes.PYQ_STORAGE_DIR
    pyq_routes.PYQ_STORAGE_DIR = TEST_UPLOAD_DIR

    test_engine = create_engine(
        f"sqlite:///{TEST_DB_PATH.as_posix()}",
        connect_args={"check_same_thread": False},
    )

    @event.listens_for(test_engine, "connect")
    def _fk_on(dbapi_conn, _record):
        cur = dbapi_conn.cursor()
        cur.execute("PRAGMA foreign_keys=ON")
        cur.close()

    TestingSessionLocal = sessionmaker(
        bind=test_engine, autocommit=False, autoflush=False, expire_on_commit=False
    )
    Base.metadata.create_all(bind=test_engine)

    with TestingSessionLocal() as db:
        seed_initial_metadata(db)
        db.add(
            User(
                full_name="Test Admin",
                email="admin@example.com",
                password_hash=hash_password("AdminPass123"),
                role="admin",
            )
        )
        db.add(
            User(
                full_name="Test Student",
                email="student@example.com",
                password_hash=hash_password("StudentPass123"),
                role="student",
            )
        )
        db.commit()

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client

    app.dependency_overrides.clear()
    pyq_routes.PYQ_STORAGE_DIR = original_storage
    test_engine.dispose()
    if TEST_DB_PATH.exists():
        TEST_DB_PATH.unlink()
    if TEST_UPLOAD_DIR.exists():
        for f in TEST_UPLOAD_DIR.glob("*"):
            f.unlink(missing_ok=True)
        TEST_UPLOAD_DIR.rmdir()


def _headers(client: TestClient, email: str, password: str) -> dict[str, str]:
    res = client.post("/api/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def test_pyq_upload_extraction_review_and_permissions(client: TestClient, monkeypatch):
    # Force deterministic offline parser during unit test (never hit live Gemini API)
    from app.core.config import get_settings

    settings = get_settings()
    monkeypatch.setattr(settings, "gemini_api_key", "")

    admin_headers = _headers(client, "admin@example.com", "AdminPass123")
    student_headers = _headers(client, "student@example.com", "StudentPass123")

    # Students cannot access admin PYQ endpoints
    assert client.get("/api/admin/pyq/papers", headers=student_headers).status_code == 403

    tn_board = next(b for b in client.get("/api/boards").json() if b["code"] == "TN_STATE")
    tn_class = client.get(f"/api/classes?board_id={tn_board['id']}").json()[0]
    tn_subject = client.get(
        f"/api/subjects?board_id={tn_board['id']}&class_id={tn_class['id']}"
    ).json()[0]

    # Seed & verify a demo syllabus with matching chapters
    syl_res = client.post(
        "/api/admin/syllabuses",
        headers=admin_headers,
        json={
            "board_id": tn_board["id"],
            "class_id": tn_class["id"],
            "subject_id": tn_subject["id"],
            "title": "Demo TN Science Test Syllabus",
            "academic_year": "2025-2026",
            "version": "test-1.0",
            "source_name": "Test Fixture",
            "license_type": "private_upload",
            "chapters": [
                {
                    "chapter_number": 1,
                    "name": "Optics",
                    "concepts": [{"topic": "Convex lens", "sub_topic": "focal length"}],
                },
                {
                    "chapter_number": 2,
                    "name": "Electricity",
                    "concepts": [{"topic": "Ohm's Law", "sub_topic": "resistance voltage current"}],
                },
            ],
        },
    )
    assert syl_res.status_code == 201
    syl_id = syl_res.json()["id"]
    client.post(
        f"/api/admin/syllabuses/{syl_id}/verify",
        headers=admin_headers,
        json={"status": "verified"},
    )

    # Reject non-PDF upload
    bad_file = client.post(
        "/api/admin/pyq/upload",
        headers=admin_headers,
        data={
            "board_id": str(tn_board["id"]),
            "class_id": str(tn_class["id"]),
            "subject_id": str(tn_subject["id"]),
            "title": "Bad File",
            "academic_year": "2024",
            "source_name": "Test",
        },
        files={"file": ("notes.txt", b"hello world", "text/plain")},
    )
    assert bad_file.status_code == 400

    # Upload text-based PDF fixture
    text_pdf = _make_text_pdf_bytes()
    upload_res = client.post(
        "/api/admin/pyq/upload",
        headers=admin_headers,
        data={
            "board_id": str(tn_board["id"]),
            "class_id": str(tn_class["id"]),
            "subject_id": str(tn_subject["id"]),
            "syllabus_id": str(syl_id),
            "title": "Demo Text Question Paper (Test Fixture)",
            "academic_year": "2024",
            "exam_type": "public_exam",
            "document_kind": "question_paper",
            "source_name": "Unit Test Fixture",
            "license_type": "official_public",
        },
        files={"file": ("demo_paper.pdf", text_pdf, "application/pdf")},
    )
    assert upload_res.status_code == 201
    paper_id = upload_res.json()["id"]
    assert upload_res.json()["page_count"] == 1

    # Analyze PDF with PyMuPDF + deterministic heuristic parser
    analyze_res = client.post(
        f"/api/admin/pyq/papers/{paper_id}/analyze",
        headers=admin_headers,
    )
    assert analyze_res.status_code == 200
    body = analyze_res.json()
    assert body["extraction_method"] == "pymupdf_text"
    assert body["extracted_count"] == 3
    assert body["paper"]["is_scanned"] is False
    assert body["paper"]["ocr_required"] is False

    # Inspect extracted questions
    detail = client.get(f"/api/admin/pyq/papers/{paper_id}", headers=admin_headers).json()
    questions = detail["extracted_questions"]
    assert len(questions) == 3
    q1 = questions[0]
    q2 = questions[1]
    q3 = questions[2]
    assert q1["question_type"] == "MCQ"
    assert q1["marks"] == 1
    assert len(q1["options_json"]) == 4
    assert q2["chapter_name"] == "Electricity"
    assert q2["marks"] == 2
    assert q3["chapter_name"] == "Optics"
    assert all(q["verification_status"] == "pending_review" for q in questions)

    # Draft paper is hidden from students
    assert client.get("/api/pyq/papers", headers=student_headers).json() == []

    # Admin edits Q2 -> marked human_edited
    edit_res = client.patch(
        f"/api/admin/pyq/questions/{q2['id']}",
        headers=admin_headers,
        json={"difficulty": "medium", "topic": "Ohm's Law", "competency": "application"},
    )
    assert edit_res.status_code == 200
    assert edit_res.json()["classification_source"] == "human_edited"
    assert edit_res.json()["topic"] == "Ohm's Law"

    # Admin approves Q1 and Q2 (leaving Q3 pending)
    bulk_res = client.post(
        "/api/admin/pyq/questions/bulk-review",
        headers=admin_headers,
        json={"question_ids": [q1["id"], q2["id"]], "verification_status": "approved"},
    )
    assert bulk_res.status_code == 200
    assert bulk_res.json()["updated_count"] == 2

    # Verify paper -> student sees paper and ONLY the 2 approved questions
    v_res = client.post(
        f"/api/admin/pyq/papers/{paper_id}/verify",
        headers=admin_headers,
        json={"status": "verified"},
    )
    assert v_res.status_code == 200

    lib_list = client.get("/api/pyq/papers", headers=student_headers).json()
    assert len(lib_list) == 1
    student_detail = client.get(
        f"/api/pyq/papers/{paper_id}", headers=student_headers
    ).json()
    assert len(student_detail["extracted_questions"]) == 2
    assert student_detail["raw_extracted_text"] is None

    # Subject pyq_count synced automatically
    subj = client.get(
        f"/api/subjects?board_id={tn_board['id']}&class_id={tn_class['id']}"
    ).json()[0]
    assert subj["pyq_count"] == 1

    # PDF file download endpoint returns actual PDF bytes
    pdf_dl = client.get(f"/api/pyq/papers/{paper_id}/file", headers=student_headers)
    assert pdf_dl.status_code == 200
    assert pdf_dl.content.startswith(b"%PDF")

    # Delete paper -> removes file & reverts pyq_count to 0
    assert (
        client.delete(f"/api/admin/pyq/papers/{paper_id}", headers=admin_headers).status_code
        == 204
    )
    subj_after = client.get(
        f"/api/subjects?board_id={tn_board['id']}&class_id={tn_class['id']}"
    ).json()[0]
    assert subj_after["pyq_count"] == 0


def test_scanned_pdf_detection_and_private_access(client: TestClient, monkeypatch):
    from app.core.config import get_settings

    monkeypatch.setattr(get_settings(), "gemini_api_key", "")

    admin_headers = _headers(client, "admin@example.com", "AdminPass123")
    student_headers = _headers(client, "student@example.com", "StudentPass123")

    tn_board = next(b for b in client.get("/api/boards").json() if b["code"] == "TN_STATE")
    tn_class = client.get(f"/api/classes?board_id={tn_board['id']}").json()[0]
    tn_subject = client.get(
        f"/api/subjects?board_id={tn_board['id']}&class_id={tn_class['id']}"
    ).json()[0]

    scanned_pdf = _make_scanned_pdf_bytes()
    upload_res = client.post(
        "/api/admin/pyq/upload",
        headers=admin_headers,
        data={
            "board_id": str(tn_board["id"]),
            "class_id": str(tn_class["id"]),
            "subject_id": str(tn_subject["id"]),
            "title": "Private Scanned Paper (Test Fixture)",
            "academic_year": "2023",
            "source_name": "Private Scan",
            "license_type": "private_upload",
        },
        files={"file": ("scan.pdf", scanned_pdf, "application/pdf")},
    )
    assert upload_res.status_code == 201
    paper_id = upload_res.json()["id"]

    analyze_res = client.post(
        f"/api/admin/pyq/papers/{paper_id}/analyze",
        headers=admin_headers,
    )
    assert analyze_res.status_code == 200
    data = analyze_res.json()
    assert data["paper"]["is_scanned"] is True
    assert data["paper"]["ocr_required"] is True
    assert data["extraction_method"] == "ocr_needed"
    assert data["extracted_count"] == 0
    assert data["warning"] is not None

    # Even if verified, private_upload MUST stay hidden from other students
    client.post(
        f"/api/admin/pyq/papers/{paper_id}/verify",
        headers=admin_headers,
        json={"status": "verified"},
    )
    assert client.get("/api/pyq/papers", headers=student_headers).json() == []
    assert (
        client.get(f"/api/pyq/papers/{paper_id}", headers=student_headers).status_code == 404
    )
    assert (
        client.get(f"/api/pyq/papers/{paper_id}/file", headers=student_headers).status_code
        == 403
    )

    assert (
        client.delete(f"/api/admin/pyq/papers/{paper_id}", headers=admin_headers).status_code
        == 204
    )
