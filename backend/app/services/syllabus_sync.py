"""Reconcile existing PYQs against the newest syllabus and optional textbook PDF."""

from __future__ import annotations

import json
import re
from typing import Any

from google import genai
from google.genai import types
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.pyq import ExtractedQuestion
from app.models.syllabus import Syllabus


class _ReconcileItem(BaseModel):
    question_id: int
    in_syllabus: bool
    chapter_id: int | None = None
    topic: str | None = None
    note: str


class _ReconcileBatch(BaseModel):
    items: list[_ReconcileItem]


def _extract_textbook_excerpt(textbook_bytes: bytes | None) -> str:
    if not textbook_bytes:
        return ""
    try:
        import pymupdf

        parts: list[str] = []
        with pymupdf.open(stream=textbook_bytes, filetype="pdf") as doc:
            for page in doc[:20]:
                txt = (page.get_text("text") or "").strip()
                if txt:
                    parts.append(txt)
        return "\n".join(parts)[:12000]
    except Exception:
        return ""


def _tokens(text: str) -> set[str]:
    return {w for w in re.findall(r"[a-z0-9]+", (text or "").lower()) if len(w) > 2}


def _heuristic_reconcile(
    questions: list[ExtractedQuestion],
    active_chapters: list[Any],
    deleted_chapters: list[Any],
) -> dict[int, _ReconcileItem]:
    deleted_names = {c.name.strip().lower() for c in deleted_chapters}
    deleted_topics = {
        x.topic.strip().lower()
        for c in deleted_chapters
        for x in c.concepts
    } | {
        x.topic.strip().lower()
        for c in active_chapters
        for x in c.concepts
        if x.is_deleted_from_syllabus
    }
    active_by_id = {c.id: c for c in active_chapters}
    active_by_name = {c.name.strip().lower(): c for c in active_chapters}

    decisions: dict[int, _ReconcileItem] = {}
    for q in questions:
        ch_name = (q.chapter_name or "").strip().lower()
        topic_name = (q.topic or "").strip().lower()

        if ch_name in deleted_names or (topic_name and topic_name in deleted_topics):
            decisions[q.id] = _ReconcileItem(
                question_id=q.id,
                in_syllabus=False,
                chapter_id=None,
                topic=q.topic,
                note="Out of syllabus: chapter or topic was removed in the newest syllabus.",
            )
            continue

        matched_ch = active_by_id.get(q.chapter_id) if q.chapter_id else None
        if matched_ch is None and ch_name in active_by_name:
            matched_ch = active_by_name[ch_name]

        if matched_ch is None:
            q_toks = _tokens(f"{q.question_text} {q.topic or ''} {q.chapter_name or ''}")
            best_score = 0
            for ch in active_chapters:
                ch_toks = _tokens(
                    ch.name + " " + " ".join(x.topic for x in ch.concepts if not x.is_deleted_from_syllabus)
                )
                overlap = len(q_toks & ch_toks)
                if overlap > best_score:
                    best_score = overlap
                    matched_ch = ch
            if best_score == 0:
                matched_ch = None

        if matched_ch is not None:
            decisions[q.id] = _ReconcileItem(
                question_id=q.id,
                in_syllabus=True,
                chapter_id=matched_ch.id,
                topic=q.topic,
                note=f"Aligned with newest syllabus chapter: {matched_ch.name}.",
            )
        else:
            decisions[q.id] = _ReconcileItem(
                question_id=q.id,
                in_syllabus=False,
                chapter_id=None,
                topic=q.topic,
                note="Out of syllabus: no matching chapter or concept found in newest syllabus.",
            )
    return decisions


def _ai_reconcile(
    syllabus: Syllabus,
    questions: list[ExtractedQuestion],
    active_chapters: list[Any],
    textbook_excerpt: str,
) -> dict[int, _ReconcileItem]:
    settings = get_settings()
    if not settings.gemini_api_key or settings.gemini_api_key == "your_gemini_api_key_here":
        return {}

    payload = {
        "board": syllabus.board.name if syllabus.board else "",
        "class": syllabus.school_class.name if syllabus.school_class else "",
        "subject": syllabus.subject.name if syllabus.subject else "",
        "academic_year": syllabus.academic_year,
        "active_chapters": [
            {
                "id": c.id,
                "name": c.name,
                "topics": [x.topic for x in c.concepts if not x.is_deleted_from_syllabus],
            }
            for c in active_chapters
        ],
        "textbook_excerpt": textbook_excerpt,
        "questions": [
            {
                "question_id": q.id,
                "current_chapter": q.chapter_name,
                "current_topic": q.topic,
                "text": q.question_text[:400],
            }
            for q in questions[:40]
        ],
    }
    prompt = (
        "Compare each question against the newest syllabus active_chapters and optional textbook_excerpt. "
        "If a question belongs to an active chapter/topic, set in_syllabus=true and provide the matching chapter_id. "
        "If it belongs to a removed/deleted topic or is outside the newest syllabus/textbook, set in_syllabus=false "
        "and explain briefly in note.\n"
        + json.dumps(payload, ensure_ascii=False)
    )
    try:
        response = genai.Client(api_key=settings.gemini_api_key).models.generate_content(
            model=settings.gemini_model,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=_ReconcileBatch,
            ),
        )
        batch = _ReconcileBatch.model_validate_json(response.text or "")
        return {item.question_id: item for item in batch.items}
    except Exception:
        return {}


def reconcile_questions_with_syllabus(
    db: Session,
    syllabus: Syllabus,
    textbook_bytes: bytes | None = None,
    remove_out_of_syllabus: bool = False,
) -> dict[str, Any]:
    """Classify existing PYQ questions against the newest syllabus & optional textbook."""
    active_chapters = [c for c in syllabus.chapters if not c.is_deleted_from_syllabus]
    deleted_chapters = [c for c in syllabus.chapters if c.is_deleted_from_syllabus]
    active_by_id = {c.id: c for c in active_chapters}

    questions = db.scalars(
        select(ExtractedQuestion).where(
            ExtractedQuestion.board_id == syllabus.board_id,
            ExtractedQuestion.class_id == syllabus.class_id,
            ExtractedQuestion.subject_id == syllabus.subject_id,
        )
    ).all()

    textbook_excerpt = _extract_textbook_excerpt(textbook_bytes)
    decisions = _heuristic_reconcile(questions, active_chapters, deleted_chapters)
    ai_decisions = _ai_reconcile(syllabus, questions, active_chapters, textbook_excerpt)
    for qid, item in ai_decisions.items():
        if qid in decisions:
            if item.in_syllabus and item.chapter_id not in active_by_id:
                continue
            decisions[qid] = item

    updated_count = 0
    in_syllabus_count = 0
    out_of_syllabus_count = 0
    removed_count = 0

    for q in questions:
        decision = decisions.get(q.id)
        if decision is None:
            continue
        if decision.in_syllabus and decision.chapter_id in active_by_id:
            ch = active_by_id[decision.chapter_id]
            q.chapter_id = ch.id
            q.chapter_name = ch.name
            if decision.topic:
                q.topic = decision.topic
            q.is_out_of_syllabus = False
            q.syllabus_match_note = decision.note[:255]
            in_syllabus_count += 1
            updated_count += 1
        else:
            q.is_out_of_syllabus = True
            q.syllabus_match_note = decision.note[:255]
            out_of_syllabus_count += 1
            if remove_out_of_syllabus:
                db.delete(q)
                removed_count += 1
            else:
                updated_count += 1

    db.commit()
    return {
        "syllabus_id": syllabus.id,
        "total_checked": len(questions),
        "in_syllabus_count": in_syllabus_count,
        "out_of_syllabus_count": out_of_syllabus_count,
        "updated_count": updated_count,
        "removed_count": removed_count,
        "used_textbook": bool(textbook_excerpt),
        "used_ai": bool(ai_decisions),
    }
