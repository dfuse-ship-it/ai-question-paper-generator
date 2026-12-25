"""Pydantic schemas for syllabuses, chapters, concepts, and verification."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

LicenseType = Literal["official_public", "open_license", "licensed", "private_upload"]
VerificationStatus = Literal["draft", "verified", "rejected"]


class ConceptCreateRequest(BaseModel):
    topic: str = Field(..., min_length=1, max_length=200)
    sub_topic: str | None = Field(default=None, max_length=200)
    learning_objective: str | None = None
    is_deleted_from_syllabus: bool = False

    @field_validator("topic")
    @classmethod
    def clean_topic(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Topic cannot be empty.")
        return cleaned


class ConceptResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    chapter_id: int
    topic: str
    sub_topic: str | None = None
    learning_objective: str | None = None
    is_deleted_from_syllabus: bool


class ChapterCreateRequest(BaseModel):
    chapter_number: int = Field(..., ge=1, le=200)
    name: str = Field(..., min_length=2, max_length=200)
    description: str | None = None
    is_deleted_from_syllabus: bool = False
    weightage_marks: int | None = Field(default=None, ge=0, le=500)
    order_index: int = Field(default=0, ge=0)
    concepts: list[ConceptCreateRequest] = Field(default_factory=list)

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Chapter name must be at least 2 characters.")
        return cleaned


class ChapterUpdateRequest(BaseModel):
    chapter_number: int | None = Field(default=None, ge=1, le=200)
    name: str | None = Field(default=None, min_length=2, max_length=200)
    description: str | None = None
    is_deleted_from_syllabus: bool | None = None
    weightage_marks: int | None = Field(default=None, ge=0, le=500)
    order_index: int | None = Field(default=None, ge=0)


class ChapterResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    syllabus_id: int
    chapter_number: int
    name: str
    description: str | None = None
    is_deleted_from_syllabus: bool
    weightage_marks: int | None = None
    order_index: int
    concepts: list[ConceptResponse] = Field(default_factory=list)


class SyllabusCreateRequest(BaseModel):
    board_id: int
    class_id: int
    subject_id: int
    title: str = Field(..., min_length=3, max_length=200)
    academic_year: str = Field(..., min_length=4, max_length=20)
    version: str = Field(default="1.0", min_length=1, max_length=40)
    source_name: str = Field(..., min_length=2, max_length=200)
    source_url: str | None = Field(default=None, max_length=500)
    license_type: LicenseType = "official_public"
    notes: str | None = None
    chapters: list[ChapterCreateRequest] = Field(default_factory=list)

    @field_validator("title", "academic_year", "version", "source_name")
    @classmethod
    def strip_required(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be empty.")
        return cleaned


class SyllabusUpdateRequest(BaseModel):
    title: str | None = Field(default=None, min_length=3, max_length=200)
    academic_year: str | None = Field(default=None, min_length=4, max_length=20)
    version: str | None = Field(default=None, min_length=1, max_length=40)
    source_name: str | None = Field(default=None, min_length=2, max_length=200)
    source_url: str | None = Field(default=None, max_length=500)
    license_type: LicenseType | None = None
    notes: str | None = None
    is_active: bool | None = None


class VerifyStatusRequest(BaseModel):
    status: Literal["verified", "rejected", "draft"]
    notes: str | None = None


class SyllabusSummaryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    board_id: int
    class_id: int
    subject_id: int
    board_name: str | None = None
    class_name: str | None = None
    subject_name: str | None = None
    title: str
    academic_year: str
    version: str
    source_name: str
    source_url: str | None = None
    license_type: str
    notes: str | None = None
    verification_status: str
    is_active: bool
    chapter_count: int
    active_chapter_count: int
    concept_count: int
    verified_at: datetime | None = None
    created_at: datetime


class SyllabusDetailResponse(SyllabusSummaryResponse):
    chapters: list[ChapterResponse] = Field(default_factory=list)
