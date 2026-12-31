from fastapi import APIRouter, Depends, HTTPException
from typing import Literal
from fastapi.responses import Response
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.blueprint import ExaminationBlueprint
from app.models.generated import GeneratedPaper
from app.models.pyq import ExtractedQuestion, PreviousYearPaper
from app.models.syllabus import Syllabus
from app.services.paper_engine import select_questions
from app.services.paper_validation import validate_paper
from app.services.trends import calculate_trends, trend_scores
from app.services.ai_questions import generate_drafts
from app.services.semantic import semantic_scores
from app.models.attempt import PracticeAttempt
from app.core.config import get_settings
from app.models.template import QuestionTemplate
from types import SimpleNamespace
from queue import Queue
from threading import Thread
import json
from fastapi.responses import StreamingResponse

router = APIRouter(prefix="/api/papers", tags=["Generated papers"])


class GenerateRequest(BaseModel):
    syllabus_id: int
    blueprint_id: int
    chapter_ids: list[int] | None = None
    use_trends: bool = True
    difficulty: str | None = None
    generate_with_ai: bool = False


@router.post("")
def generate(payload: GenerateRequest, db: Session = Depends(get_db), user=Depends(get_current_user)):
    return build_paper(payload, db, user)


def build_paper(payload, db, user, progress=lambda stage: None):
    progress("Loading syllabus and blueprint")
    syllabus = db.get(Syllabus, payload.syllabus_id)
    bp = db.get(ExaminationBlueprint, payload.blueprint_id)
    if not syllabus or not bp or not syllabus.is_active or not bp.is_active:
        raise HTTPException(400, "Active syllabus and blueprint required.")
    if syllabus.verification_status != "verified" or bp.verification_status != "verified":
        raise HTTPException(400, "Verify the syllabus and blueprint first.")
    if (bp.board_id, bp.class_id, bp.subject_id, bp.academic_year) != (
        syllabus.board_id, syllabus.class_id, syllabus.subject_id, syllabus.academic_year
    ) or (bp.syllabus_id is not None and bp.syllabus_id != syllabus.id):
        raise HTTPException(400, "Blueprint and syllabus must share curriculum and year.")
    allowed = {c.id for c in syllabus.chapters if not c.is_deleted_from_syllabus}
    selected = set(payload.chapter_ids) if payload.chapter_ids is not None else allowed
    if not selected or not selected <= allowed:
        raise HTTPException(400, "Select chapters from the active syllabus.")
    sections = list(bp.sections)
    if not sections or any(s.questions_to_answer < 1 or s.total_questions < s.questions_to_answer
                           or s.marks_per_question < 1 for s in sections):
        raise HTTPException(400, "Blueprint sections are incomplete.")
    if sum(s.questions_to_answer * s.marks_per_question for s in sections) != bp.total_marks:
        raise HTTPException(400, "Blueprint marks do not add up.")
    progress("Analysing previous-year papers and trends")
    questions = db.scalars(select(ExtractedQuestion).join(PreviousYearPaper).where(
        ExtractedQuestion.board_id == syllabus.board_id,
        ExtractedQuestion.class_id == syllabus.class_id,
        ExtractedQuestion.subject_id == syllabus.subject_id,
        ExtractedQuestion.chapter_id.in_(selected),
        ExtractedQuestion.verification_status == "approved",
        ExtractedQuestion.is_out_of_syllabus.is_(False),
        PreviousYearPaper.verification_status == "verified",
        PreviousYearPaper.license_type != "private_upload",
        PreviousYearPaper.document_kind == "question_paper",
    )).all()
    templates = db.scalars(select(QuestionTemplate).where(
        QuestionTemplate.chapter_id.in_(selected), QuestionTemplate.status == "approved"
    )).all()
    candidates = list(questions)
    for t in templates:
        candidates.append(SimpleNamespace(
            id=-t.id, template_id=t.id, paper_id=0, chapter_id=t.chapter_id,
            chapter_name=t.chapter.name, topic=t.topic, question_text=t.text, answer_text=t.answer,
            options_json=t.options, marks=t.marks, question_type=t.question_type,
            difficulty=t.difficulty, competency=t.competency, verification_status="approved",
            source_page=None, origin="practice_template"))
    papers = db.scalars(select(PreviousYearPaper).where(
        PreviousYearPaper.board_id == syllabus.board_id,
        PreviousYearPaper.class_id == syllabus.class_id,
        PreviousYearPaper.subject_id == syllabus.subject_id,
        PreviousYearPaper.verification_status == "verified",
        PreviousYearPaper.license_type != "private_upload",
        PreviousYearPaper.document_kind == "question_paper",
    )).all()
    trends = calculate_trends(questions, papers)
    scores = trend_scores(trends, get_settings().trend_weights)
    selection_options = {"chapter_constraints": bp.chapter_constraints,
                         "difficulty_distribution": {k.lower(): v for k, v in (bp.difficulty_distribution or {}).items()},
                         "competency_distribution": {k.lower(): v for k, v in (bp.competency_distribution or {}).items()}}
    chapters = [c for c in syllabus.chapters if c.id in selected]
    selection_options["semantic_scores"] = semantic_scores(get_settings().embedding_model_path, chapters, candidates)
    progress("Selecting questions")
    result, errors, _ = select_questions(sections, candidates, selected, payload.use_trends, payload.difficulty, scores,
                                         **selection_options)
    if errors and payload.generate_with_ai:
        progress("Generating AI practice drafts")
        drafts = []
        for section, partial in zip(sections, result):
            multiplier = 2 if section.has_internal_choice else 1
            missing = (section.total_questions - len(partial["questions"])) * multiplier
            if missing:
                batch = generate_drafts(syllabus, chapters, section, missing, payload.difficulty, questions)
                for draft in batch:
                    draft.id = -(len(drafts) + len(templates) + 1)
                    drafts.append(draft)
        result, errors, _ = select_questions(sections, candidates + drafts, selected,
                                               payload.use_trends, payload.difficulty, scores, **selection_options)
    if errors:
        raise HTTPException(422, detail=" ".join(errors) + " Add approved questions or adjust the blueprint.")
    progress("Validating paper")
    validation = validate_paper(result, bp)
    if not validation["valid"]:
        raise HTTPException(422, detail=" ".join(validation["errors"]))
    content = {"sections": result, "total_marks": bp.total_marks,
               "duration_minutes": bp.duration_minutes, "instructions": bp.instructions,
               "official": bp.is_official and all(q["origin"] == "reviewed_pyq" and
                   q.get("alternative", {}).get("origin", "reviewed_pyq") == "reviewed_pyq"
                   for s in result for q in s["questions"]),
               "academic_year": syllabus.academic_year,
               "validation": validation}
    paper = GeneratedPaper(user_id=user.id, syllabus_id=syllabus.id, blueprint_id=bp.id,
                           title=bp.name, content=content)
    progress("Saving final paper")
    db.add(paper)
    db.commit()
    db.refresh(paper)
    return {"id": paper.id, "title": paper.title, "content": paper.content}


@router.post("/generate-stream")
def generate_stream(payload: GenerateRequest, db: Session = Depends(get_db), user=Depends(get_current_user)):
    """Send actual processing stages as newline-delimited JSON."""
    events = Queue()

    def work():
        try:
            result = build_paper(payload, db, user, lambda stage: events.put({"stage": stage}))
            events.put({"paper": result})
        except HTTPException as exc:
            db.rollback()
            events.put({"error": str(exc.detail)})
        except Exception:
            db.rollback()
            events.put({"error": "Paper generation failed. Please try again."})
        finally:
            events.put(None)

    def stream():
        worker = Thread(target=work)
        worker.start()
        while True:
            event = events.get()
            if event is None:
                break
            yield json.dumps(event, ensure_ascii=False) + "\n"
        worker.join()

    return StreamingResponse(stream(), media_type="application/x-ndjson")


@router.get("")
def history(db: Session = Depends(get_db), user=Depends(get_current_user)):
    papers = db.scalars(select(GeneratedPaper).where(GeneratedPaper.user_id == user.id)
                        .order_by(GeneratedPaper.id.desc())).all()
    return [{"id": p.id, "title": p.title, "content": p.content} for p in papers]


class AttemptRequest(BaseModel):
    awarded_marks: list[int]


@router.post("/{paper_id}/attempts")
def record_attempt(paper_id: int, payload: AttemptRequest, db: Session = Depends(get_db),
                   user=Depends(get_current_user)):
    paper = db.get(GeneratedPaper, paper_id)
    if not paper or paper.user_id != user.id:
        raise HTTPException(404, "Paper not found.")
    questions = [q for s in paper.content["sections"] for q in s["questions"]]
    if any(s["answer_count"] != len(s["questions"]) for s in paper.content["sections"]):
        raise HTTPException(422, "Self-assessment for optional sections needs a teacher's total.")
    if len(payload.awarded_marks) != len(questions) or any(
        mark < 0 or mark > q["marks"] for mark, q in zip(payload.awarded_marks, questions)
    ):
        raise HTTPException(422, "Enter a valid mark for each question.")
    chapters = {}
    for mark, q in zip(payload.awarded_marks, questions):
        entry = chapters.setdefault(str(q["chapter_id"]), {"name": q["chapter"], "score": 0, "total": 0})
        entry["score"] += mark
        entry["total"] += q["marks"]
    attempt = PracticeAttempt(user_id=user.id, paper_id=paper.id, score=sum(payload.awarded_marks),
                              total=paper.content["total_marks"], chapter_scores=chapters)
    db.add(attempt)
    db.commit()
    return {"score": attempt.score, "total": attempt.total}


@router.get("/progress/summary")
def progress(db: Session = Depends(get_db), user=Depends(get_current_user)):
    attempts = db.scalars(select(PracticeAttempt).where(PracticeAttempt.user_id == user.id)
                          .order_by(PracticeAttempt.id)).all()
    return [{"paper_id": a.paper_id, "score": a.score, "total": a.total,
             "chapters": a.chapter_scores, "created_at": a.created_at} for a in attempts]


@router.get("/analytics/{syllabus_id}")
def analytics(syllabus_id: int, db: Session = Depends(get_db), user=Depends(get_current_user)):
    syllabus = db.get(Syllabus, syllabus_id)
    if not syllabus or syllabus.verification_status != "verified" or not syllabus.is_active:
        raise HTTPException(404, "Verified syllabus not found.")
    papers = db.scalars(select(PreviousYearPaper).where(
        PreviousYearPaper.board_id == syllabus.board_id,
        PreviousYearPaper.class_id == syllabus.class_id,
        PreviousYearPaper.subject_id == syllabus.subject_id,
        PreviousYearPaper.verification_status == "verified",
        PreviousYearPaper.license_type != "private_upload",
        PreviousYearPaper.document_kind == "question_paper",
    )).all()
    chapters = [c.id for c in syllabus.chapters if not c.is_deleted_from_syllabus]
    questions = db.scalars(select(ExtractedQuestion).where(
        ExtractedQuestion.paper_id.in_([p.id for p in papers]),
        ExtractedQuestion.chapter_id.in_(chapters),
        ExtractedQuestion.verification_status == "approved",
        ExtractedQuestion.is_out_of_syllabus.is_(False),
    )).all()
    return calculate_trends(questions, papers)


@router.delete("/{paper_id}", status_code=204)
def delete_paper(paper_id: int, db: Session = Depends(get_db),
                 user=Depends(get_current_user)):
    paper = db.get(GeneratedPaper, paper_id)
    if not paper or paper.user_id != user.id:
        raise HTTPException(404, "Paper not found.")
    db.query(PracticeAttempt).filter(PracticeAttempt.paper_id == paper_id).delete()
    db.delete(paper)
    db.commit()
    return None


@router.get("/{paper_id}/pdf")
def pdf(paper_id: int, mode: Literal["paper", "answers", "solutions", "analysis", "breakdown"] = "paper",
        db: Session = Depends(get_db), user=Depends(get_current_user)):
    paper = db.get(GeneratedPaper, paper_id)
    if not paper or paper.user_id != user.id:
        raise HTTPException(404, "Paper not found.")
    import fitz
    mode_titles = {
        "answers": " - Answer key",
        "solutions": " - Detailed solutions",
        "analysis": " - Selection analysis",
        "breakdown": " - Chapter-wise breakdown",
    }
    lines = [paper.title + mode_titles.get(mode, ""),
             f"Total marks: {paper.content['total_marks']} | Minutes: {paper.content['duration_minutes']}",
             paper.content.get("instructions") or ""]
    number = 0
    chapter_breakdown = {}
    for section in paper.content["sections"]:
        lines.append(f"Section {section['code']}: {section['title']}")
        for question in section["questions"]:
            number += 1
            lines.append(f"{number}. {question['text']} [{question['marks']} marks]")
            chapter_breakdown.setdefault(question["chapter"], {"questions": 0, "marks": 0})
            chapter_breakdown[question["chapter"]]["questions"] += 1
            chapter_breakdown[question["chapter"]]["marks"] += question["marks"]
            if mode == "paper":
                lines.extend(str(o) for o in (question.get("options") or []))
            elif mode in {"answers", "solutions"}:
                lines.append(question.get("answer") or "Answer unavailable.")
                if mode == "solutions":
                    lines.append("Working/solution: " + (question.get("answer") or "Teacher review required."))
            else:
                lines.append(question.get("explanation") or "")
            if question.get("alternative"):
                alternative = question["alternative"]
                lines.append("OR")
                lines.append(alternative["text"])
                if mode == "paper":
                    lines.extend(str(o) for o in (alternative.get("options") or []))
                elif mode in {"answers", "solutions"}:
                    lines.append(alternative.get("answer") or "Answer unavailable.")
                    if mode == "solutions":
                        lines.append("Working/solution: " + (alternative.get("answer") or "Teacher review required."))
                else:
                    lines.append(alternative.get("explanation") or "")
    if mode == "breakdown":
        lines.append("Chapter-wise breakdown")
        for chapter, totals in chapter_breakdown.items():
            lines.append(f"{chapter}: {totals['questions']} question(s), {totals['marks']} marks")
    from html import escape
    from io import BytesIO
    buffer = BytesIO()
    story = fitz.Story(html="".join(f"<p>{escape(line)}</p>" for line in lines),
                       user_css="body { font-family: sans-serif; font-size: 11pt; } p { margin: 0 0 8pt 0; }")
    writer = fitz.DocumentWriter(buffer)
    page_rect = fitz.paper_rect("a4")
    content_rect = page_rect + (40, 40, -40, -40)
    more = True
    while more:
        device = writer.begin_page(page_rect)
        more, _ = story.place(content_rect)
        story.draw(device)
        writer.end_page()
    writer.close()
    data = buffer.getvalue()
    return Response(data, media_type="application/pdf",
                    headers={"Content-Disposition": f'attachment; filename="paper-{paper_id}.pdf"'})
