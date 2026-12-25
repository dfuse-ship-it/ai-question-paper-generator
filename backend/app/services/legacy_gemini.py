"""Preserved helper for the existing POST /generate-paper endpoint.

In Phase 5 this will be expanded into the full syllabus-aware, blueprint-driven
AI question generation engine connected to the Question Selection Intelligence Engine.
"""

from fastapi import HTTPException
from google import genai
from google.genai import errors as genai_errors
from google.genai import types

from app.core.config import get_settings
from app.schemas.legacy_paper import (
    GeneratedPaperContent,
    GeneratePaperRequest,
    GeneratePaperResponse,
)


def build_paper_prompt(payload: GeneratePaperRequest) -> str:
    chapters_text = ", ".join(payload.chapters)
    question_types_text = ", ".join(payload.question_types)
    return (
        f"You are an experienced Indian school examiner.\n"
        f"Generate a well-balanced question paper with the following specifications:\n"
        f"- Board: {payload.board}\n"
        f"- Class: {payload.class_level}\n"
        f"- Subject: {payload.subject}\n"
        f"- Chapters: {chapters_text}\n"
        f"- Total Marks: {payload.total_marks}\n"
        f"- Allowed Question Types: {question_types_text}\n\n"
        f"Requirements:\n"
        f"1. Align difficulty, terminology, and syllabus depth with {payload.board} Class {payload.class_level} standards.\n"
        f"2. Cover all requested chapters and include all requested question types where feasible.\n"
        f"3. Assign realistic positive integer marks to each question so that the sum of marks across ALL questions equals EXACTLY {payload.total_marks}.\n"
        f"4. Number questions sequentially starting from 1.\n"
        f"5. For MCQ questions, provide exactly 4 options in the `options` field; for all other question types, set `options` to null.\n"
        f"6. Provide a clear, accurate model answer (and brief key points for higher-mark questions) for every question."
    )


def generate_legacy_paper(payload: GeneratePaperRequest) -> GeneratePaperResponse:
    settings = get_settings()
    if not settings.gemini_api_key or settings.gemini_api_key == "your_gemini_api_key_here":
        raise HTTPException(
            status_code=500,
            detail="GEMINI_API_KEY is not configured. Set it in backend/.env.",
        )

    prompt = build_paper_prompt(payload)
    try:
        client = genai.Client(api_key=settings.gemini_api_key)
        response = client.models.generate_content(
            model=settings.gemini_model,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=GeneratedPaperContent,
                temperature=0.7,
            ),
        )
    except genai_errors.APIError as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Gemini API error: {exc.message}",
        ) from exc

    parsed = response.parsed
    if parsed is None:
        if not response.text:
            raise HTTPException(
                status_code=502,
                detail="Gemini API returned an empty response.",
            )
        try:
            parsed = GeneratedPaperContent.model_validate_json(response.text)
        except Exception as exc:
            raise HTTPException(
                status_code=502,
                detail="Gemini API returned invalid structured output.",
            ) from exc

    actual_total_marks = sum(q.marks for q in parsed.questions)

    return GeneratePaperResponse(
        title=parsed.title,
        board=payload.board,
        class_level=payload.class_level,
        subject=payload.subject,
        chapters=payload.chapters,
        total_marks=actual_total_marks,
        questions=parsed.questions,
    )
