"""Automated tests for Phase 1 backend foundation.

Covers:
- Health endpoint & database connectivity
- Seeded board/class/subject directory and strict board isolation
- Student registration (always assigned 'student' role)
- Duplicate email rejection
- Login & wrong password rejection
- Protected /api/auth/me endpoint
- Updating study preferences (valid & cross-board mismatch rejection)
- Dashboard summary returns honest zero/empty dataset state
"""

import os
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

# Point tests at a temporary isolated SQLite database file
TEST_DB_PATH = Path(__file__).resolve().parent / "test_phase1.db"
os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB_PATH.as_posix()}"
os.environ["JWT_SECRET_KEY"] = "test-secret-key-for-phase1-unit-tests-only-123456"

from app.core.config import get_settings  # noqa: E402

get_settings.cache_clear()

from app.db.seed import seed_initial_metadata  # noqa: E402
from app.db.session import SessionLocal, engine, init_db  # noqa: E402
from main import app  # noqa: E402


@pytest.fixture(autouse=True, scope="module")
def setup_test_database():
    if TEST_DB_PATH.exists():
        TEST_DB_PATH.unlink()
    init_db()
    with SessionLocal() as db:
        seed_initial_metadata(db)
    yield
    engine.dispose()
    if TEST_DB_PATH.exists():
        TEST_DB_PATH.unlink()


@pytest.fixture()
def client() -> TestClient:
    return TestClient(app)


def test_health_check(client: TestClient):
    res = client.get("/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["database"] == "ok"


def test_boards_classes_and_subjects_isolated(client: TestClient):
    boards_res = client.get("/api/boards")
    assert boards_res.status_code == 200
    boards = boards_res.json()
    codes = {b["code"] for b in boards}
    assert codes == {"TN_STATE", "CBSE", "ICSE"}

    tn_board = next(b for b in boards if b["code"] == "TN_STATE")
    cbse_board = next(b for b in boards if b["code"] == "CBSE")

    tn_classes = client.get(f"/api/classes?board_id={tn_board['id']}").json()
    cbse_classes = client.get(f"/api/classes?board_id={cbse_board['id']}").json()
    assert len(tn_classes) == 1 and tn_classes[0]["level"] == 10
    assert len(cbse_classes) == 1 and cbse_classes[0]["level"] == 10
    assert tn_classes[0]["id"] != cbse_classes[0]["id"]

    # Requesting subjects with mismatched board & class must return empty list
    mixed = client.get(
        f"/api/subjects?board_id={tn_board['id']}&class_id={cbse_classes[0]['id']}"
    ).json()
    assert mixed == []

    tn_subjects = client.get(
        f"/api/subjects?board_id={tn_board['id']}&class_id={tn_classes[0]['id']}"
    ).json()
    assert len(tn_subjects) == 1
    assert tn_subjects[0]["name"] == "Science"
    # Honest empty flags: no fabricated syllabus/blueprint/PYQs
    assert tn_subjects[0]["has_verified_syllabus"] is False
    assert tn_subjects[0]["has_verified_blueprint"] is False
    assert tn_subjects[0]["pyq_count"] == 0


def test_auth_register_login_and_dashboard(client: TestClient):
    # Unauthenticated access must fail
    assert client.get("/api/auth/me").status_code == 401
    assert client.get("/api/dashboard/summary").status_code == 401

    # Register student
    reg_res = client.post(
        "/api/auth/register",
        json={
            "full_name": "Arun Kumar",
            "email": "Arun.Student@Example.com",
            "password": "StrongPassword123",
        },
    )
    assert reg_res.status_code == 201
    reg_body = reg_res.json()
    assert reg_body["user"]["email"] == "arun.student@example.com"
    assert reg_body["user"]["role"] == "student"
    assert reg_body["user"]["preferred_board_id"] is not None
    token = reg_body["access_token"]

    # Duplicate email rejected
    dup_res = client.post(
        "/api/auth/register",
        json={
            "full_name": "Arun Again",
            "email": "arun.student@example.com",
            "password": "AnotherPassword123",
        },
    )
    assert dup_res.status_code == 409

    # Wrong password rejected
    bad_login = client.post(
        "/api/auth/login",
        json={"email": "arun.student@example.com", "password": "WrongPassword"},
    )
    assert bad_login.status_code == 401

    # Valid login succeeds
    login_res = client.post(
        "/api/auth/login",
        json={"email": "arun.student@example.com", "password": "StrongPassword123"},
    )
    assert login_res.status_code == 200
    headers = {"Authorization": f"Bearer {token}"}

    # /me returns the logged-in user
    me_res = client.get("/api/auth/me", headers=headers)
    assert me_res.status_code == 200
    assert me_res.json()["full_name"] == "Arun Kumar"

    # Dashboard summary reflects real empty dataset
    dash_res = client.get("/api/dashboard/summary", headers=headers)
    assert dash_res.status_code == 200
    dash = dash_res.json()
    assert dash["user_name"] == "Arun Kumar"
    assert dash["supported_boards_count"] == 3
    assert dash["pyq_papers_uploaded"] == 0
    assert dash["generated_papers_count"] == 0
    assert dash["recent_papers"] == []
    assert dash["selected_curriculum"]["board"]["code"] == "TN_STATE"

    # Cross-board mismatch in preferences update must be rejected
    boards = client.get("/api/boards").json()
    tn_board = next(b for b in boards if b["code"] == "TN_STATE")
    cbse_board = next(b for b in boards if b["code"] == "CBSE")
    cbse_class = client.get(f"/api/classes?board_id={cbse_board['id']}").json()[0]
    cbse_subject = client.get(
        f"/api/subjects?board_id={cbse_board['id']}&class_id={cbse_class['id']}"
    ).json()[0]

    mismatch_res = client.patch(
        "/api/auth/me/preferences",
        headers=headers,
        json={
            "preferred_board_id": tn_board["id"],
            "preferred_class_id": cbse_class["id"],
            "preferred_subject_id": cbse_subject["id"],
        },
    )
    assert mismatch_res.status_code == 400

    # Valid update to CBSE Class 10 Science succeeds
    update_res = client.patch(
        "/api/auth/me/preferences",
        headers=headers,
        json={
            "full_name": "Arun K",
            "preferred_board_id": cbse_board["id"],
            "preferred_class_id": cbse_class["id"],
            "preferred_subject_id": cbse_subject["id"],
        },
    )
    assert update_res.status_code == 200
    updated = update_res.json()
    assert updated["full_name"] == "Arun K"
    assert updated["preferred_board_id"] == cbse_board["id"]
