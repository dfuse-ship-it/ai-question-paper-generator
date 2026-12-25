"""Automated tests for Phase 2 backend features.

Uses demonstration test records clearly labeled as test fixtures — never presented
as official examination data.
"""

from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

from app.core.security import hash_password
from app.db.base import Base
from app.db.seed import seed_initial_metadata
from app.db.session import get_db
from app.models.user import User
from main import app

TEST_DB_PATH = Path(__file__).resolve().parent / "test_phase2.db"


@pytest.fixture(scope="module")
def client():
    if TEST_DB_PATH.exists():
        TEST_DB_PATH.unlink()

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
    test_engine.dispose()
    if TEST_DB_PATH.exists():
        TEST_DB_PATH.unlink()


def _auth_headers(client: TestClient, email: str, password: str) -> dict[str, str]:
    res = client.post("/api/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.text
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def test_student_blocked_from_admin_routes(client: TestClient):
    student_headers = _auth_headers(client, "student@example.com", "StudentPass123")
    assert client.get("/api/admin/overview", headers=student_headers).status_code == 403
    assert client.get("/api/admin/boards", headers=student_headers).status_code == 403
    assert client.get("/api/admin/syllabuses", headers=student_headers).status_code == 403
    assert client.get("/api/admin/blueprints", headers=student_headers).status_code == 403


def test_admin_board_class_subject_crud_and_isolation(client: TestClient):
    admin_headers = _auth_headers(client, "admin@example.com", "AdminPass123")

    b_res = client.post(
        "/api/admin/boards",
        headers=admin_headers,
        json={
            "code": "DEMO_STATE",
            "name": "Demo State Board",
            "short_name": "Demo Board",
            "region": "Test Region",
        },
    )
    assert b_res.status_code == 201
    board_id = b_res.json()["id"]

    # Duplicate code rejected
    assert (
        client.post(
            "/api/admin/boards",
            headers=admin_headers,
            json={
                "code": "DEMO_STATE",
                "name": "Demo Duplicate",
                "short_name": "Dup",
            },
        ).status_code
        == 409
    )

    c_res = client.post(
        "/api/admin/classes",
        headers=admin_headers,
        json={"board_id": board_id, "level": 9, "name": "Class 9"},
    )
    assert c_res.status_code == 201
    class_id = c_res.json()["id"]

    # Cross-board subject creation must fail
    tn_board = next(b for b in client.get("/api/boards").json() if b["code"] == "TN_STATE")
    assert (
        client.post(
            "/api/admin/subjects",
            headers=admin_headers,
            json={
                "board_id": tn_board["id"],
                "class_id": class_id,
                "code": "MATH",
                "name": "Mathematics",
            },
        ).status_code
        == 400
    )

    s_res = client.post(
        "/api/admin/subjects",
        headers=admin_headers,
        json={
            "board_id": board_id,
            "class_id": class_id,
            "code": "MATH",
            "name": "Mathematics",
        },
    )
    assert s_res.status_code == 201
    assert s_res.json()["has_verified_syllabus"] is False

    assert client.delete(f"/api/admin/boards/{board_id}", headers=admin_headers).status_code == 204


def test_syllabus_workflow_and_subject_readiness_sync(client: TestClient):
    admin_headers = _auth_headers(client, "admin@example.com", "AdminPass123")
    student_headers = _auth_headers(client, "student@example.com", "StudentPass123")

    tn_board = next(b for b in client.get("/api/boards").json() if b["code"] == "TN_STATE")
    tn_class = client.get(f"/api/classes?board_id={tn_board['id']}").json()[0]
    tn_subject = client.get(
        f"/api/subjects?board_id={tn_board['id']}&class_id={tn_class['id']}"
    ).json()[0]

    empty_syl = client.post(
        "/api/admin/syllabuses",
        headers=admin_headers,
        json={
            "board_id": tn_board["id"],
            "class_id": tn_class["id"],
            "subject_id": tn_subject["id"],
            "title": "Demo TN Class 10 Science Syllabus (Test Fixture)",
            "academic_year": "2025-2026",
            "version": "test-1.0",
            "source_name": "Unit Test Fixture",
            "license_type": "private_upload",
        },
    )
    assert empty_syl.status_code == 201
    syl_id = empty_syl.json()["id"]

    # Draft syllabus must NOT appear on public student endpoint
    assert client.get(f"/api/syllabuses?subject_id={tn_subject['id']}").json() == []

    # Verifying with 0 active chapters fails
    assert (
        client.post(
            f"/api/admin/syllabuses/{syl_id}/verify",
            headers=admin_headers,
            json={"status": "verified"},
        ).status_code
        == 400
    )

    ch_res = client.post(
        f"/api/admin/syllabuses/{syl_id}/chapters",
        headers=admin_headers,
        json={
            "chapter_number": 1,
            "name": "Demo Unit 1 (Test Fixture)",
            "concepts": [{"topic": "Sample Topic", "sub_topic": "Sample Sub-topic"}],
        },
    )
    assert ch_res.status_code == 201
    ch_id = ch_res.json()["id"]
    assert len(ch_res.json()["concepts"]) == 1

    v_res = client.post(
        f"/api/admin/syllabuses/{syl_id}/verify",
        headers=admin_headers,
        json={"status": "verified"},
    )
    assert v_res.status_code == 200
    assert v_res.json()["verification_status"] == "verified"

    public_list = client.get(f"/api/syllabuses?subject_id={tn_subject['id']}").json()
    assert len(public_list) == 1
    assert public_list[0]["chapter_count"] == 1

    refreshed_subject = client.get(
        f"/api/subjects?board_id={tn_board['id']}&class_id={tn_class['id']}"
    ).json()[0]
    assert refreshed_subject["has_verified_syllabus"] is True

    upd_ch = client.patch(
        f"/api/admin/chapters/{ch_id}",
        headers=admin_headers,
        json={"is_deleted_from_syllabus": True},
    )
    assert upd_ch.status_code == 200
    assert upd_ch.json()["is_deleted_from_syllabus"] is True

    dash = client.get("/api/dashboard/summary", headers=student_headers).json()
    assert dash["verified_syllabuses_count"] == 1

    assert client.delete(f"/api/admin/syllabuses/{syl_id}", headers=admin_headers).status_code == 204
    after_subject = client.get(
        f"/api/subjects?board_id={tn_board['id']}&class_id={tn_class['id']}"
    ).json()[0]
    assert after_subject["has_verified_syllabus"] is False


def test_blueprint_validation_and_verification(client: TestClient):
    admin_headers = _auth_headers(client, "admin@example.com", "AdminPass123")
    tn_board = next(b for b in client.get("/api/boards").json() if b["code"] == "TN_STATE")
    tn_class = client.get(f"/api/classes?board_id={tn_board['id']}").json()[0]
    tn_subject = client.get(
        f"/api/subjects?board_id={tn_board['id']}&class_id={tn_class['id']}"
    ).json()[0]

    # Section marks mismatch must fail (10 != 25)
    bad_marks = client.post(
        "/api/admin/blueprints",
        headers=admin_headers,
        json={
            "board_id": tn_board["id"],
            "class_id": tn_class["id"],
            "subject_id": tn_subject["id"],
            "name": "Invalid Demo Blueprint",
            "exam_type": "custom_practice",
            "academic_year": "2025-2026",
            "total_marks": 25,
            "duration_minutes": 60,
            "is_official": False,
            "sections": [
                {
                    "section_code": "A",
                    "title": "MCQs",
                    "question_type": "MCQ",
                    "total_questions": 10,
                    "questions_to_answer": 10,
                    "marks_per_question": 1,
                }
            ],
        },
    )
    assert bad_marks.status_code == 422

    # Difficulty percentages not summing to 100 must fail
    bad_dist = client.post(
        "/api/admin/blueprints",
        headers=admin_headers,
        json={
            "board_id": tn_board["id"],
            "class_id": tn_class["id"],
            "subject_id": tn_subject["id"],
            "name": "Invalid Dist Blueprint",
            "exam_type": "custom_practice",
            "academic_year": "2025-2026",
            "total_marks": 10,
            "duration_minutes": 30,
            "is_official": False,
            "difficulty_distribution": {"easy": 40, "medium": 40, "hard": 10},
            "sections": [
                {
                    "section_code": "A",
                    "title": "MCQs",
                    "question_type": "MCQ",
                    "total_questions": 10,
                    "questions_to_answer": 10,
                    "marks_per_question": 1,
                }
            ],
        },
    )
    assert bad_dist.status_code == 422

    # Official blueprint without source_name must fail
    bad_official = client.post(
        "/api/admin/blueprints",
        headers=admin_headers,
        json={
            "board_id": tn_board["id"],
            "class_id": tn_class["id"],
            "subject_id": tn_subject["id"],
            "name": "Official Without Source",
            "exam_type": "public_exam",
            "academic_year": "2025-2026",
            "total_marks": 10,
            "duration_minutes": 30,
            "is_official": True,
            "sections": [
                {
                    "section_code": "A",
                    "title": "MCQs",
                    "question_type": "MCQ",
                    "total_questions": 10,
                    "questions_to_answer": 10,
                    "marks_per_question": 1,
                }
            ],
        },
    )
    assert bad_official.status_code == 422

    # Valid custom practice blueprint
    ok_res = client.post(
        "/api/admin/blueprints",
        headers=admin_headers,
        json={
            "board_id": tn_board["id"],
            "class_id": tn_class["id"],
            "subject_id": tn_subject["id"],
            "name": "Demo Custom Practice Test (Test Fixture)",
            "exam_type": "custom_practice",
            "academic_year": "2025-2026",
            "total_marks": 25,
            "duration_minutes": 60,
            "is_official": False,
            "difficulty_distribution": {"easy": 30, "medium": 50, "hard": 20},
            "competency_distribution": {
                "knowledge": 30,
                "understanding": 30,
                "application": 25,
                "analysis": 15,
            },
            "sections": [
                {
                    "section_code": "Part I",
                    "title": "Objective Questions",
                    "question_type": "MCQ",
                    "total_questions": 5,
                    "questions_to_answer": 5,
                    "marks_per_question": 1,
                },
                {
                    "section_code": "Part II",
                    "title": "Short Answers",
                    "question_type": "Short Answer",
                    "total_questions": 6,
                    "questions_to_answer": 5,
                    "marks_per_question": 2,
                    "has_internal_choice": False,
                },
                {
                    "section_code": "Part III",
                    "title": "Long Answers",
                    "question_type": "Long Answer",
                    "total_questions": 2,
                    "questions_to_answer": 2,
                    "marks_per_question": 5,
                    "has_internal_choice": True,
                },
            ],
        },
    )
    assert ok_res.status_code == 201
    bp_id = ok_res.json()["id"]
    assert ok_res.json()["computed_section_marks"] == 25
    assert ok_res.json()["marks_match"] is True

    # Draft blueprint hidden from student endpoint
    assert client.get(f"/api/blueprints?subject_id={tn_subject['id']}").json() == []

    verify_res = client.post(
        f"/api/admin/blueprints/{bp_id}/verify",
        headers=admin_headers,
        json={"status": "verified"},
    )
    assert verify_res.status_code == 200
    assert len(client.get(f"/api/blueprints?subject_id={tn_subject['id']}").json()) == 1

    subj = client.get(
        f"/api/subjects?board_id={tn_board['id']}&class_id={tn_class['id']}"
    ).json()[0]
    assert subj["has_verified_blueprint"] is True

    assert client.delete(f"/api/admin/blueprints/{bp_id}", headers=admin_headers).status_code == 204
    subj_after = client.get(
        f"/api/subjects?board_id={tn_board['id']}&class_id={tn_class['id']}"
    ).json()[0]
    assert subj_after["has_verified_blueprint"] is False
