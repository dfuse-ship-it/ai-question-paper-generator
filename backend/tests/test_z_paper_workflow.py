"""End-to-end paper workflow using explicitly fictional practice fixtures."""
from types import SimpleNamespace as NS

import fitz
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.api.deps import get_current_user
from app.db.base import Base
from app.db.seed import seed_initial_metadata
from app.db.session import get_db
from app.models import EducationBoard, SchoolClass, Subject, Syllabus, Chapter, User
from app.models.blueprint import ExaminationBlueprint, BlueprintSection
from app.models.template import QuestionTemplate
from app.services.trends import calculate_trends, trend_scores
from main import app


def test_year_normalization():
    papers = [NS(id=1, academic_year="2023"), NS(id=2, academic_year="2024"), NS(id=3, academic_year="2024")]
    questions = [NS(paper_id=i, topic="Matter", chapter_name="Matter", marks=2,
                    question_type="Short Answer", difficulty="medium", competency="understanding") for i in (1, 2)]
    result = calculate_trends(questions, papers)
    assert result["topics"][0]["normalized_frequency"] == 0.75
    assert trend_scores(result)["matter"] > 0


def test_paper_workflow(monkeypatch):
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    with Session(engine, expire_on_commit=False) as db:
        seed_initial_metadata(db)
        board = db.query(EducationBoard).filter_by(code="TN_STATE").one()
        cls = db.query(SchoolClass).filter_by(board_id=board.id).one()
        subject = db.query(Subject).filter_by(class_id=cls.id).one()
        user = User(full_name="Demo Student", email="demo@example.com", password_hash="fixture")
        syllabus = Syllabus(board_id=board.id, class_id=cls.id, subject_id=subject.id,
                           title="Demonstration syllabus", academic_year="demo", source_name="Test fixture",
                           verification_status="verified")
        chapter = Chapter(chapter_number=1, name="Demo electricity")
        syllabus.chapters.append(chapter)
        bp = ExaminationBlueprint(board_id=board.id, class_id=cls.id, subject_id=subject.id,
            syllabus=syllabus, name="Demo practice", academic_year="demo", total_marks=2,
            duration_minutes=20, verification_status="verified", is_official=False)
        bp.sections.append(BlueprintSection(section_code="A", title="Short answers",
            question_type="Short Answer", total_questions=1, questions_to_answer=1, marks_per_question=2))
        db.add_all([user, syllabus, bp])
        db.flush()
        db.add(QuestionTemplate(chapter_id=chapter.id, text="Define current.", answer="Charge per unit time.",
            question_type="Short Answer", marks=2, topic="Current", difficulty="medium",
            competency="understanding", status="approved"))
        db.commit()
        uid, sid, bid = user.id, syllabus.id, bp.id

    def database():
        with Session(engine, expire_on_commit=False) as db:
            yield db

    def student():
        return NS(id=uid)

    app.dependency_overrides[get_db] = database
    app.dependency_overrides[get_current_user] = student
    try:
        with TestClient(app) as client:
            response = client.post("/api/papers/generate-stream", json={"syllabus_id": sid, "blueprint_id": bid})
            import json
            events = [json.loads(line) for line in response.text.splitlines()]
            paper = events[-1]["paper"]
            assert paper["content"]["validation"]["valid"]
            assert paper["content"]["sections"][0]["questions"][0]["origin"] == "practice_template"
            assert client.get("/api/papers").json()[0]["id"] == paper["id"]
            pdf = client.get(f"/api/papers/{paper['id']}/pdf?mode=answers")
            with fitz.open(stream=pdf.content, filetype="pdf") as doc:
                assert "Charge per unit time" in doc[0].get_text()
            solutions_pdf = client.get(f"/api/papers/{paper['id']}/pdf?mode=solutions")
            assert solutions_pdf.status_code == 200
            breakdown_pdf = client.get(f"/api/papers/{paper['id']}/pdf?mode=breakdown")
            assert breakdown_pdf.status_code == 200
            with fitz.open(stream=breakdown_pdf.content, filetype="pdf") as doc:
                assert "Chapter-wise breakdown" in doc[0].get_text()
            attempt = client.post(f"/api/papers/{paper['id']}/attempts", json={"awarded_marks": [2]})
            assert attempt.json() == {"score": 2, "total": 2}
            assert client.get("/api/papers/progress/summary").json()[0]["score"] == 2
            assert client.get(f"/api/papers/analytics/{sid}").json()["paper_count"] == 0
            with Session(engine) as db:
                bp = db.get(ExaminationBlueprint, bid)
                bp.sections[0].has_internal_choice = True
                db.commit()
            def draft(*args):
                with Session(engine) as db:
                    chapter_id = db.query(Chapter).one().id
                return [NS(id=-1, paper_id=-1, chapter_id=chapter_id, chapter_name="Demo electricity",
                    topic="Current", question_text="What is an ampere?", answer_text="One coulomb per second.",
                    options_json=None, marks=2, question_type="Short Answer", difficulty="medium",
                    competency="understanding", verification_status="draft", source_page=None, origin="ai_generated")]
            monkeypatch.setattr("app.api.routes.papers.generate_drafts", draft)
            response = client.post("/api/papers", json={"syllabus_id": sid, "blueprint_id": bid, "generate_with_ai": True})
            assert response.status_code == 200, response.text
            question = response.json()["content"]["sections"][0]["questions"][0]
            assert question["alternative"]["origin"] == "ai_generated"
            delete_response = client.delete(f"/api/papers/{paper['id']}")
            assert delete_response.status_code == 204
            remaining = client.get("/api/papers").json()
            assert all(item["id"] != paper["id"] for item in remaining)
    finally:
        app.dependency_overrides.clear()
        engine.dispose()

def test_arithmetic_validation():
    from app.services.arithmetic import matches
    assert matches("6 / 3", 2)
    assert not matches("6 / 3", 3)
    assert not matches("2 ** 100", 1)
    assert not matches("some_name()", 1)
