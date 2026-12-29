from fastapi import APIRouter, Depends, HTTPException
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

router = APIRouter(prefix="/api/papers", tags=["Generated papers"])


class GenerateRequest(BaseModel):
    syllabus_id: int
    blueprint_id: int
    chapter_ids: list[int] | None = None
    use_trends: bool = True
    difficulty: str | None = None


@router.post("")
def generate(payload: GenerateRequest, db: Session = Depends(get_db), user=Depends(get_current_user)):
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
    questions = db.scalars(select(ExtractedQuestion).join(PreviousYearPaper).where(
        ExtractedQuestion.board_id == syllabus.board_id,
        ExtractedQuestion.class_id == syllabus.class_id,
        ExtractedQuestion.subject_id == syllabus.subject_id,
        ExtractedQuestion.chapter_id.in_(selected),
        ExtractedQuestion.verification_status == "approved",
        PreviousYearPaper.verification_status == "verified",
        PreviousYearPaper.license_type != "private_upload",
        PreviousYearPaper.document_kind == "question_paper",
    )).all()
    result, errors, _ = select_questions(sections, questions, selected, payload.use_trends, payload.difficulty)
    if errors:
        raise HTTPException(422, detail=" ".join(errors) + " Add approved questions or adjust the blueprint.")
    content = {"sections": result, "total_marks": bp.total_marks,
               "duration_minutes": bp.duration_minutes, "instructions": bp.instructions,
               "official": bp.is_official, "academic_year": syllabus.academic_year}
    paper = GeneratedPaper(user_id=user.id, syllabus_id=syllabus.id, blueprint_id=bp.id,
                           title=bp.name, content=content)
    db.add(paper)
    db.commit()
    db.refresh(paper)
    return {"id": paper.id, "title": paper.title, "content": paper.content}


@router.get("")
def history(db: Session = Depends(get_db), user=Depends(get_current_user)):
    papers = db.scalars(select(GeneratedPaper).where(GeneratedPaper.user_id == user.id)
                        .order_by(GeneratedPaper.id.desc())).all()
    return [{"id": p.id, "title": p.title, "content": p.content} for p in papers]


@router.get("/{paper_id}/pdf")
def pdf(paper_id: int, db: Session = Depends(get_db), user=Depends(get_current_user)):
    paper = db.get(GeneratedPaper, paper_id)
    if not paper or paper.user_id != user.id:
        raise HTTPException(404, "Paper not found.")
    import fitz
    doc = fitz.open()
    page = doc.new_page()
    lines = [paper.title, f"Total marks: {paper.content['total_marks']} | Minutes: {paper.content['duration_minutes']}",
             paper.content.get("instructions") or ""]
    number = 0
    for section in paper.content["sections"]:
        lines.append(f"Section {section['code']}: {section['title']}")
        for question in section["questions"]:
            number += 1
            lines.append(f"{number}. {question['text']} [{question['marks']} marks]")
            lines.extend(str(o) for o in (question.get("options") or []))
    y = 50
    for line in lines:
        import textwrap
        for part in textwrap.wrap(line, 85) or [""]:
            if y > 780:
                page = doc.new_page()
                y = 50
            page.insert_text((40, y), part, fontsize=11)
            y += 17
        y += 8
    data = doc.tobytes()
    doc.close()
    return Response(data, media_type="application/pdf",
                    headers={"Content-Disposition": f'attachment; filename="paper-{paper_id}.pdf"'})
