"""Generate original practice questions using the configured Gemini provider."""
import json
from types import SimpleNamespace

from fastapi import HTTPException
from google import genai
from google.genai import types
from pydantic import BaseModel, Field

from app.core.config import get_settings
from app.services.paper_engine import normalized
from app.services.arithmetic import matches


class DraftQuestion(BaseModel):
    chapter_id: int
    topic: str
    text: str
    answer: str
    difficulty: str
    competency: str
    options: list[str] = Field(default_factory=list)
    correct_option_index: int | None = None
    calculation: str | None = None
    numeric_result: float | None = None


class DraftBatch(BaseModel):
    questions: list[DraftQuestion]


def generate_drafts(syllabus, chapters, section, count, difficulty=None, sample_pyqs=None):
    settings = get_settings()
    if not settings.gemini_api_key or settings.gemini_api_key == "your_gemini_api_key_here":
        raise HTTPException(422, "AI generation requires GEMINI_API_KEY in the backend environment.")
    chapter_ids = {c.id for c in chapters}
    examples = [
        {
            "chapter": getattr(q, "chapter_name", ""),
            "topic": getattr(q, "topic", ""),
            "type": getattr(q, "question_type", ""),
            "marks": getattr(q, "marks", section.marks_per_question),
            "question": getattr(q, "question_text", ""),
        }
        for q in (sample_pyqs or [])
        if getattr(q, "chapter_id", None) in chapter_ids and getattr(q, "question_text", "").strip()
    ][:4]
    context = {"board": syllabus.board.name, "class": syllabus.school_class.name,
               "subject": syllabus.subject.name, "year": syllabus.academic_year,
               "chapters": [{"id": c.id, "name": c.name, "concepts": [
                   {"topic": x.topic, "objective": x.learning_objective}
                   for x in c.concepts if not x.is_deleted_from_syllabus]} for c in chapters],
               "type": section.question_type, "marks": section.marks_per_question,
               "difficulty": difficulty or "balanced",
               "style_reference_pyqs": examples}
    prompt = (f"Act as the official {syllabus.board.name} examination question-paper preparation team "
              f"for {syllabus.school_class.name} {syllabus.subject.name}. "
              "Create original board-standard questions using only the supplied curriculum, matching the "
              "style, phrasing, and rigor of the supplied style_reference_pyqs without copying them. "
              "Return exactly the requested count. Include a complete model answer and working for numerical "
              "questions. Use the requested difficulty exactly when specified. For multiple choice provide four distinct options and identify the correct option "
              "in the answer. For multiple choice set correct_option_index to the zero-based index. "
              "For numerical questions supply a Python arithmetic expression and numeric_result. "
              "Use valid chapter IDs.\n"
              + json.dumps({"count": count, "curriculum": context}, ensure_ascii=False))
    try:
        response = genai.Client(api_key=settings.gemini_api_key).models.generate_content(
            model=settings.gemini_model, contents=prompt,
            config=types.GenerateContentConfig(response_mime_type="application/json",
                                              response_schema=DraftBatch))
        batch = DraftBatch.model_validate_json(response.text or "")
    except Exception as exc:
        raise HTTPException(502, "AI generation failed or returned invalid output.") from exc
    by_id = {c.id: c for c in chapters}
    result, seen = [], set()
    for draft in batch.questions:
        key = normalized(draft.text)
        if draft.chapter_id not in by_id or not key or key in seen or not draft.answer.strip():
            continue
        if difficulty and draft.difficulty.lower() != difficulty.lower():
            continue
        concepts = [c.topic.lower() for c in by_id[draft.chapter_id].concepts if not c.is_deleted_from_syllabus]
        if concepts and draft.topic.lower() not in concepts:
            continue
        if "choice" in section.question_type.lower() or "mcq" in section.question_type.lower():
            if (len(set(draft.options)) != 4 or draft.correct_option_index is None
                    or not 0 <= draft.correct_option_index < 4):
                continue
            draft.answer = draft.options[draft.correct_option_index] + " — " + draft.answer
        if "numerical" in section.question_type.lower():
            if draft.calculation is None or draft.numeric_result is None or not matches(draft.calculation, draft.numeric_result):
                continue
            draft.answer += f"\nCalculation: {draft.calculation} = {draft.numeric_result}"
        seen.add(key)
        result.append(SimpleNamespace(
            id=-(len(result) + 1), paper_id=-1, chapter_id=draft.chapter_id,
            chapter_name=by_id[draft.chapter_id].name, topic=draft.topic,
            question_text=draft.text, answer_text=draft.answer, options_json=draft.options or None,
            marks=section.marks_per_question, question_type=section.question_type,
            difficulty=draft.difficulty, competency=draft.competency,
            verification_status="draft", source_page=None, origin="ai_generated"))
    return result
