"""Pydantic schemas for PYQ papers, extraction results, and question review."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

LicenseType = Literal["official_public", "open_license", "licensed", "private_upload"]
DocumentKind = Literal["question_paper", "marking_scheme"]
DifficultyLevel = Literal["easy", "medium", "hard"]
CompetencyLevel = Literal[
    "knowledge", "understanding", "application", "analysis", "evaluation"
]
QuestionVerificationStatus = Literal["pending_review", "approved", "rejected"]


class ExtractedQuestionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    paper_id: int
    board_id: int
    class_id: int
    subject_id: int
    academic_year: str
    section_code: str | None = None
    question_number: str
    parent_question_number: str | None = None
    question_text: str
    options_json: list[str] | None = None
    question_type: str
    marks: int
    chapter_id: int | None = None
    chapter_name: str | None = None
    topic: str | None = None
    sub_topic: str | None = None
    difficulty: str
    competency: str
    answer_text: str | None = None
    source_page: int | None = None
    ai_confidence: float | None = None
    classification_source: str
    verification_status: str
    is_out_of_syllabus: bool = False
    syllabus_match_note: str | None = None
    review_notes: str | None = None
    reviewed_at: datetime | None = None
    created_at: datetime


class ExtractedQuestionUpdateRequest(BaseModel):
    section_code: str | None = Field(default=None, max_length=40)
    question_number: str | None = Field(default=None, min_length=1, max_length=30)
    parent_question_number: str | None = Field(default=None, max_length=30)
    question_text: str | None = Field(default=None, min_length=2)
    options_json: list[str] | None = None
    question_type: str | None = Field(default=None, max_length=80)
    marks: int | None = Field(default=None, ge=1, le=100)
    chapter_id: int | None = None
    chapter_name: str | None = Field(default=None, max_length=200)
    topic: str | None = Field(default=None, max_length=200)
    sub_topic: str | None = Field(default=None, max_length=200)
    difficulty: DifficultyLevel | None = None
    competency: CompetencyLevel | None = None
    answer_text: str | None = None
    source_page: int | None = Field(default=None, ge=1)
    verification_status: QuestionVerificationStatus | None = None
    review_notes: str | None = None


class ExtractedQuestionCreateRequest(BaseModel):
    section_code: str | None = Field(default=None, max_length=40)
    question_number: str = Field(..., min_length=1, max_length=30)
    parent_question_number: str | None = Field(default=None, max_length=30)
    question_text: str = Field(..., min_length=2)
    options_json: list[str] | None = None
    question_type: str = Field(default="Short Answer", max_length=80)
    marks: int = Field(default=1, ge=1, le=100)
    chapter_id: int | None = None
    chapter_name: str | None = Field(default=None, max_length=200)
    topic: str | None = Field(default=None, max_length=200)
    sub_topic: str | None = Field(default=None, max_length=200)
    difficulty: DifficultyLevel = "medium"
    competency: CompetencyLevel = "understanding"
    answer_text: str | None = None
    source_page: int | None = Field(default=None, ge=1)


class BulkReviewRequest(BaseModel):
    question_ids: list[int] = Field(..., min_length=1)
    verification_status: Literal["approved", "rejected", "pending_review"]


class PyqPaperResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    board_id: int
    class_id: int
    subject_id: int
    syllabus_id: int | None = None
    board_name: str | None = None
    class_name: str | None = None
    subject_name: str | None = None
    title: str
    academic_year: str
    exam_type: str
    document_kind: str
    linked_question_paper_id: int | None = None
    original_filename: str
    file_size_bytes: int
    page_count: int
    source_name: str
    source_url: str | None = None
    license_type: str
    is_scanned: bool
    scanned_pages_count: int
    ocr_required: bool
    extraction_method: str
    extraction_status: str
    extraction_notes: str | None = None
    verification_status: str
    question_count: int
    approved_question_count: int
    pending_question_count: int
    verified_at: datetime | None = None
    created_at: datetime


class PyqPaperDetailResponse(PyqPaperResponse):
    raw_extracted_text: str | None = None
    extracted_questions: list[ExtractedQuestionResponse] = Field(default_factory=list)


class AnalyzePaperResponse(BaseModel):
    paper: PyqPaperResponse
    extracted_count: int
    extraction_method: str
    classification_engine: str
    warning: str | None = None
