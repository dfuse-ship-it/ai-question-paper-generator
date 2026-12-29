"""PDF extraction, scanned-document detection, and AI-assisted question classifier.

Pipeline (Section D):
1. Extract text page-by-page using PyMuPDF (fitz).
2. Detect whether each page is text-based or scanned (image-only / very little text).
3. If scanned and GEMINI_API_KEY is configured, use Gemini document vision.
   If scanned and no API key is set, clearly report `ocr_required=True` (never fake results).
4. Extract and classify individual questions (and sub-questions) mapped strictly
   against the verified syllabus chapters for the selected board, class, and subject.
5. Fall back to a deterministic Python parser when GEMINI_API_KEY is not configured.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from google import genai
from google.genai import errors as genai_errors
from google.genai import types
from pydantic import BaseModel, Field

from app.core.config import get_settings

SCANNED_CHAR_THRESHOLD = 40


@dataclass
class PageExtraction:
    page_number: int
    text: str
    char_count: int
    is_scanned: bool
    image_count: int


@dataclass
class PdfExtractionResult:
    page_count: int
    pages: list[PageExtraction]
    full_text: str
    scanned_pages_count: int
    is_scanned: bool
    ocr_required: bool
    extraction_method: str
    notes: str | None = None


@dataclass
class ClassifiedQuestionDraft:
    question_number: str
    question_text: str
    section_code: str | None = None
    parent_question_number: str | None = None
    options_json: list[str] | None = None
    question_type: str = "Short Answer"
    marks: int = 1
    chapter_id: int | None = None
    chapter_name: str | None = None
    topic: str | None = None
    sub_topic: str | None = None
    difficulty: str = "medium"
    competency: str = "understanding"
    answer_text: str | None = None
    source_page: int | None = None
    ai_confidence: float | None = None
    classification_source: str = "heuristic"


class _GeminiQuestionSchema(BaseModel):
    section_code: str | None = Field(default=None, description="Section header, e.g. Part I")
    question_number: str = Field(description="Exact question number, e.g. 1, 14(a), 22(i)")
    parent_question_number: str | None = Field(
        default=None, description="Parent question number if this is a sub-question"
    )
    question_text: str = Field(description="Clean question text without trailing marks tag")
    options: list[str] | None = Field(
        default=None, description="List of options for MCQs, else null"
    )
    question_type: str = Field(
        description=(
            "One of: MCQ, Fill in the Blanks, Very Short Answer, Short Answer, "
            "Long Answer, Numerical, Case-Based, Application-Based, Diagram-Based"
        )
    )
    marks: int = Field(ge=1, le=100, description="Marks allotted to this question")
    chapter_name: str | None = Field(
        default=None, description="Closest matching chapter name from the provided syllabus list"
    )
    topic: str | None = Field(default=None, description="Main concept tested")
    sub_topic: str | None = Field(default=None, description="Specific sub-concept tested")
    difficulty: str = Field(description="One of: easy, medium, hard")
    competency: str = Field(
        description="One of: knowledge, understanding, application, analysis, evaluation"
    )
    answer_text: str | None = Field(
        default=None, description="Answer or marking key if present in the document, else null"
    )
    source_page: int | None = Field(
        default=None, description="1-based page number where this question appears"
    )
    confidence: float | None = Field(
        default=None, ge=0.0, le=1.0, description="Estimated classification confidence"
    )


class _GeminiExtractionPayload(BaseModel):
    questions: list[_GeminiQuestionSchema] = Field(default_factory=list)


def extract_text_from_pdf(pdf_path: Path) -> PdfExtractionResult:
    """Extract text page-by-page using PyMuPDF and flag scanned pages."""
    try:
        import fitz  # PyMuPDF
    except ImportError as exc:
        raise RuntimeError(
            "PyMuPDF (fitz) is not installed. Run: pip install pymupdf"
        ) from exc

    pages: list[PageExtraction] = []
    scanned_count = 0

    with fitz.open(pdf_path) as doc:
        page_count = len(doc)
        for index in range(page_count):
            page = doc[index]
            raw_text = (page.get_text("text") or "").strip()
            normalized = re.sub(r"\s+", " ", raw_text).strip()
            image_count = len(page.get_images(full=False))
            is_scanned_page = len(normalized) < SCANNED_CHAR_THRESHOLD
            if is_scanned_page:
                scanned_count += 1
            pages.append(
                PageExtraction(
                    page_number=index + 1,
                    text=raw_text,
                    char_count=len(normalized),
                    is_scanned=is_scanned_page,
                    image_count=image_count,
                )
            )

    full_text = "\n\n".join(
        f"--- PAGE {p.page_number} ---\n{p.text}" for p in pages if p.text
    ).strip()
    is_scanned_doc = page_count > 0 and scanned_count == page_count
    has_some_scanned = scanned_count > 0

    if is_scanned_doc:
        method = "ocr_needed"
        notes = (
            f"All {page_count} page(s) appear to be scanned or image-only "
            f"(fewer than {SCANNED_CHAR_THRESHOLD} extractable characters per page). "
            "Vision/OCR processing is required."
        )
    elif has_some_scanned:
        method = "mixed"
        notes = (
            f"Extracted selectable text from {page_count - scanned_count}/{page_count} page(s); "
            f"{scanned_count} page(s) appear scanned."
        )
    else:
        method = "pymupdf_text"
        notes = f"Successfully extracted selectable text from all {page_count} page(s) using PyMuPDF."

    return PdfExtractionResult(
        page_count=page_count,
        pages=pages,
        full_text=full_text,
        scanned_pages_count=scanned_count,
        is_scanned=is_scanned_doc,
        ocr_required=has_some_scanned,
        extraction_method=method,
        notes=notes,
    )


def _match_chapter_from_list(
    text: str,
    chapter_catalog: list[dict[str, Any]],
) -> tuple[int | None, str | None]:
    """Find best keyword overlap between text and verified syllabus chapters."""
    if not chapter_catalog or not text:
        return None, None
    lower_text = text.lower()

    best_score = 0
    best_match: dict[str, Any] | None = None
    for ch in chapter_catalog:
        ch_name = str(ch.get("name", ""))
        tokens = [
            tok for tok in re.findall(r"[a-zA-Z]{4,}", ch_name.lower())
            if tok not in {"chapter", "unit", "part", "with", "from", "that", "into"}
        ]
        # Also reward concept/topic word hits
        for topic in ch.get("topics", []):
            tokens.extend(
                tok for tok in re.findall(r"[a-zA-Z]{4,}", str(topic).lower())
            )
        score = sum(1 for tok in set(tokens) if tok in lower_text)
        if score > best_score:
            best_score = score
            best_match = ch

    if best_match and best_score >= 1:
        return best_match.get("id"), best_match.get("name")
    return None, None


def _normalize_difficulty(value: str | None) -> str:
    v = (value or "medium").strip().lower()
    if v in {"easy", "medium", "hard"}:
        return v
    return "medium"


def _normalize_competency(value: str | None) -> str:
    v = (value or "understanding").strip().lower()
    if v in {"knowledge", "understanding", "application", "analysis", "evaluation"}:
        return v
    return "understanding"


def _infer_question_type_and_marks(
    text: str,
    options: list[str] | None,
    explicit_marks: int | None,
) -> tuple[str, int]:
    lower = text.lower()
    marks = explicit_marks if (explicit_marks and explicit_marks > 0) else None

    if options and len(options) >= 2:
        return "MCQ", marks or 1
    if "____" in text or "fill in the blank" in lower:
        return "Fill in the Blanks", marks or 1
    if any(kw in lower for kw in ["calculate", "find the", "numerical", "ohm", "velocity", "current"]):
        if any(ch.isdigit() for ch in text):
            return "Numerical", marks or 3
    if any(kw in lower for kw in ["draw a", "diagram", "label the parts"]):
        return "Diagram-Based", marks or 4
    if marks is not None:
        if marks == 1:
            return "Very Short Answer", 1
        if marks <= 3:
            return "Short Answer", marks
        return "Long Answer", marks
    return "Short Answer", 2


def parse_questions_heuristic(
    extraction: PdfExtractionResult,
    chapter_catalog: list[dict[str, Any]],
) -> list[ClassifiedQuestionDraft]:
    """Deterministic Python parser used when Gemini API is unavailable or offline.

    Cleanly separates section headings, numbered questions, MCQ options, and
    bracketed marks tags like `(2)`, `[3 marks]`, or `2 marks`.
    """
    drafts: list[ClassifiedQuestionDraft] = []
    section_re = re.compile(
        r"^(PART|SECTION)\s*[-–:]?\s*([IVXLC]+|[A-Z])\b.*$", re.IGNORECASE
    )
    question_re = re.compile(
        r"^(?:Q(?:uestion)?\s*\.?\s*)?(\d{1,3})\s*[\.\)]\s+(.+)$", re.IGNORECASE
    )
    sub_q_re = re.compile(r"^\(?([a-d]|[ivx]{1,4})\)\s+(.+)$", re.IGNORECASE)
    marks_re = re.compile(
        r"[\[\(]\s*(\d{1,2})\s*(?:marks?|m)?\s*[\]\)]\s*$", re.IGNORECASE
    )

    current_section: str | None = None
    current_q: dict[str, Any] | None = None

    def flush_current() -> None:
        nonlocal current_q
        if not current_q:
            return
        raw_text = re.sub(r"\s+", " ", " ".join(current_q["lines"])).strip()
        if len(raw_text) < 5:
            current_q = None
            return

        explicit_marks: int | None = None
        m = marks_re.search(raw_text)
        if m:
            explicit_marks = int(m.group(1))
            raw_text = raw_text[: m.start()].strip()

        options = current_q["options"] if len(current_q["options"]) >= 2 else None
        q_type, marks = _infer_question_type_and_marks(raw_text, options, explicit_marks)
        chapter_id, chapter_name = _match_chapter_from_list(raw_text, chapter_catalog)

        drafts.append(
            ClassifiedQuestionDraft(
                section_code=current_q["section_code"],
                question_number=current_q["number"],
                parent_question_number=current_q.get("parent"),
                question_text=raw_text,
                options_json=options,
                question_type=q_type,
                marks=marks,
                chapter_id=chapter_id,
                chapter_name=chapter_name,
                topic=None,
                sub_topic=None,
                difficulty="easy" if marks == 1 else ("medium" if marks <= 3 else "hard"),
                competency="knowledge" if marks == 1 else "understanding",
                answer_text=None,
                source_page=current_q["page"],
                ai_confidence=0.45 if chapter_id else 0.25,
                classification_source="heuristic",
            )
        )
        current_q = None

    for page in extraction.pages:
        if not page.text:
            continue
        for raw_line in page.text.splitlines():
            line = raw_line.strip()
            if not line:
                continue

            sec_match = section_re.match(line)
            if sec_match:
                flush_current()
                current_section = f"{sec_match.group(1).title()} {sec_match.group(2).upper()}"
                continue

            q_match = question_re.match(line)
            if q_match:
                flush_current()
                current_q = {
                    "section_code": current_section,
                    "number": q_match.group(1),
                    "parent": None,
                    "lines": [q_match.group(2)],
                    "options": [],
                    "page": page.page_number,
                }
                continue

            if current_q is not None:
                sub_match = sub_q_re.match(line)
                if sub_match and len(line) < 120:
                    opt_label = sub_match.group(1).lower()
                    if opt_label in {"a", "b", "c", "d"} and len(current_q["options"]) < 4:
                        current_q["options"].append(f"({opt_label}) {sub_match.group(2).strip()}")
                        continue
                current_q["lines"].append(line)

    flush_current()
    return drafts


def _classify_with_gemini(
    *,
    board_name: str,
    class_name: str,
    subject_name: str,
    academic_year: str,
    chapter_catalog: list[dict[str, Any]],
    extraction: PdfExtractionResult,
    pdf_path: Path | None = None,
    use_vision: bool = False,
) -> tuple[list[ClassifiedQuestionDraft], str | None]:
    """Use Gemini structured output (text or PDF vision) to extract & classify questions."""
    settings = get_settings()
    if not settings.gemini_api_key or settings.gemini_api_key == "your_gemini_api_key_here":
        return [], "GEMINI_API_KEY is not configured."

    chapter_lines = [
        f"- {ch['name']}"
        + (f" (topics: {', '.join(ch['topics'][:6])})" if ch.get("topics") else "")
        for ch in chapter_catalog
    ]
    chapters_prompt = (
        "\n".join(chapter_lines)
        if chapter_lines
        else "No verified syllabus chapters uploaded yet — leave chapter_name null if unsure."
    )

    instruction = (
        f"You are an expert Indian school examination paper analyzer.\n"
        f"Extract EVERY individual question (separating sub-questions cleanly) from this "
        f"{board_name} {class_name} {subject_name} ({academic_year}) document.\n\n"
        f"Allowed verified syllabus chapters (match ONLY from this exact list, else null):\n"
        f"{chapters_prompt}\n\n"
        f"Rules:\n"
        f"1. Preserve exact question numbers and section codes.\n"
        f"2. Separate sub-questions and set parent_question_number when applicable.\n"
        f"3. Extract marks accurately (positive integer).\n"
        f"4. For MCQs, place options in the `options` array.\n"
        f"5. Do NOT invent missing answers — set answer_text to null if not present in the document.\n"
        f"6. Do NOT invent questions that are not actually in the uploaded document."
    )

    contents: list[Any]
    if use_vision and pdf_path is not None and pdf_path.exists():
        pdf_bytes = pdf_path.read_bytes()
        contents = [
            types.Part.from_bytes(data=pdf_bytes, mime_type="application/pdf"),
            instruction,
        ]
    else:
        contents = [f"{instruction}\n\nEXTRACTED PAPER TEXT:\n{extraction.full_text[:60000]}"]

    try:
        client = genai.Client(api_key=settings.gemini_api_key)
        response = client.models.generate_content(
            model=settings.gemini_model,
            contents=contents,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=_GeminiExtractionPayload,
                temperature=0.1,
            ),
        )
    except genai_errors.APIError as exc:
        return [], f"Gemini API error: {exc.message}"
    except Exception as exc:
        return [], f"Gemini call failed: {exc}"

    parsed = response.parsed
    if parsed is None and response.text:
        try:
            parsed = _GeminiExtractionPayload.model_validate_json(response.text)
        except Exception:
            return [], "Gemini returned invalid structured JSON."

    if parsed is None:
        return [], "Gemini returned an empty response."

    name_to_chapter = {str(ch["name"]).strip().lower(): ch for ch in chapter_catalog}
    drafts: list[ClassifiedQuestionDraft] = []
    for item in parsed.questions:
        ch_id: int | None = None
        ch_name: str | None = item.chapter_name
        if ch_name:
            matched = name_to_chapter.get(ch_name.strip().lower())
            if matched:
                ch_id = matched["id"]
                ch_name = matched["name"]
            else:
                ch_id, fallback_name = _match_chapter_from_list(ch_name, chapter_catalog)
                ch_name = fallback_name

        drafts.append(
            ClassifiedQuestionDraft(
                section_code=item.section_code,
                question_number=item.question_number.strip(),
                parent_question_number=item.parent_question_number,
                question_text=item.question_text.strip(),
                options_json=item.options,
                question_type=item.question_type.strip() or "Short Answer",
                marks=max(1, int(item.marks)),
                chapter_id=ch_id,
                chapter_name=ch_name,
                topic=item.topic,
                sub_topic=item.sub_topic,
                difficulty=_normalize_difficulty(item.difficulty),
                competency=_normalize_competency(item.competency),
                answer_text=item.answer_text,
                source_page=item.source_page,
                ai_confidence=item.confidence,
                classification_source="ai_gemini",
            )
        )
    return drafts, None


def analyze_pdf_paper(
    *,
    pdf_path: Path,
    board_name: str,
    class_name: str,
    subject_name: str,
    academic_year: str,
    chapter_catalog: list[dict[str, Any]],
) -> tuple[PdfExtractionResult, list[ClassifiedQuestionDraft], str, str | None]:
    """Run full extraction + classification pipeline and return honest diagnostics."""
    extraction = extract_text_from_pdf(pdf_path)

    settings = get_settings()
    has_gemini = bool(
        settings.gemini_api_key and settings.gemini_api_key != "your_gemini_api_key_here"
    )

    if extraction.is_scanned:
        if has_gemini:
            ai_drafts, err = _classify_with_gemini(
                board_name=board_name,
                class_name=class_name,
                subject_name=subject_name,
                academic_year=academic_year,
                chapter_catalog=chapter_catalog,
                extraction=extraction,
                pdf_path=pdf_path,
                use_vision=True,
            )
            if ai_drafts:
                extraction.extraction_method = "gemini_vision"
                extraction.notes = (
                    f"Scanned PDF ({extraction.page_count} pages) processed via Gemini Vision. "
                    "Please review every extracted question carefully before approving."
                )
                return extraction, ai_drafts, "ai_gemini_vision", None
            return (
                extraction,
                [],
                "ocr_needed",
                err or "Scanned PDF detected, and Gemini Vision returned no questions.",
            )

        return (
            extraction,
            [],
            "ocr_needed",
            (
                "Scanned/image-only PDF detected. Configure GEMINI_API_KEY in backend/.env "
                "for vision extraction, or upload a text-selectable PDF (you can also add "
                "questions manually in the review queue)."
            ),
        )

    # Text-selectable PDF: prefer Gemini structured extraction, fall back to heuristic parser.
    if has_gemini:
        ai_drafts, err = _classify_with_gemini(
            board_name=board_name,
            class_name=class_name,
            subject_name=subject_name,
            academic_year=academic_year,
            chapter_catalog=chapter_catalog,
            extraction=extraction,
            pdf_path=pdf_path,
            use_vision=False,
        )
        if ai_drafts:
            return extraction, ai_drafts, "ai_gemini", None
        heuristic_drafts = parse_questions_heuristic(extraction, chapter_catalog)
        return (
            extraction,
            heuristic_drafts,
            "heuristic_fallback",
            f"AI classification unavailable ({err}); used basic Python parser instead. Please review carefully.",
        )

    heuristic_drafts = parse_questions_heuristic(extraction, chapter_catalog)
    return (
        extraction,
        heuristic_drafts,
        "heuristic",
        (
            "GEMINI_API_KEY is not configured — extracted questions using the built-in "
            "Python text parser. Please review and classify chapters/marks before approving."
        ),
    )
