from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import require_admin
from app.db.session import get_db
from app.models.syllabus import Chapter
from app.models.template import QuestionTemplate

router = APIRouter(prefix="/api/admin/templates", tags=["Question templates"], dependencies=[Depends(require_admin)])


class TemplateInput(BaseModel):
    chapter_id: int
    text: str = Field(min_length=1)
    answer: str = Field(min_length=1)
    question_type: str = Field(min_length=1, max_length=80)
    marks: int = Field(gt=0, le=100)
    topic: str = Field(min_length=1, max_length=200)
    difficulty: str = "medium"
    competency: str = "understanding"
    options: list[str] | None = None
    status: str = "draft"


def serialize(t):
    return {"id": t.id, "chapter_id": t.chapter_id, "text": t.text, "answer": t.answer,
            "question_type": t.question_type, "marks": t.marks, "topic": t.topic,
            "difficulty": t.difficulty, "competency": t.competency, "options": t.options, "status": t.status}


def check(data, db):
    if not db.get(Chapter, data.chapter_id):
        raise HTTPException(400, "Chapter not found.")
    if data.status not in {"draft", "approved", "rejected"}:
        raise HTTPException(400, "Invalid review status.")


@router.get("")
def list_templates(db: Session = Depends(get_db)):
    return [serialize(t) for t in db.scalars(select(QuestionTemplate).order_by(QuestionTemplate.id.desc()))]


@router.post("")
def create(data: TemplateInput, db: Session = Depends(get_db)):
    check(data, db)
    t = QuestionTemplate(**data.model_dump())
    db.add(t)
    db.commit()
    db.refresh(t)
    return serialize(t)


@router.put("/{template_id}")
def update(template_id: int, data: TemplateInput, db: Session = Depends(get_db)):
    t = db.get(QuestionTemplate, template_id)
    if not t:
        raise HTTPException(404, "Template not found.")
    check(data, db)
    for key, value in data.model_dump().items():
        setattr(t, key, value)
    db.commit()
    return serialize(t)


@router.delete("/{template_id}")
def delete(template_id: int, db: Session = Depends(get_db)):
    t = db.get(QuestionTemplate, template_id)
    if not t:
        raise HTTPException(404, "Template not found.")
    db.delete(t)
    db.commit()
    return {"deleted": template_id}
