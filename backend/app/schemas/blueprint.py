"""Pydantic schemas for configurable examination blueprints and sections."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

ExamType = Literal[
    "public_exam",
    "half_yearly",
    "quarterly",
    "revision_test",
    "unit_test",
    "custom_practice",
]
LicenseType = Literal["official_public", "open_license", "licensed", "private_upload"]


class ChapterConstraintItem(BaseModel):
    chapter_id: int | None = None
    chapter_name: str = Field(..., min_length=1, max_length=200)
    min_marks: int = Field(default=0, ge=0)
    max_marks: int | None = Field(default=None, ge=0)

    @model_validator(mode="after")
    def validate_range(self) -> "ChapterConstraintItem":
        if self.max_marks is not None and self.max_marks < self.min_marks:
            raise ValueError("max_marks cannot be less than min_marks.")
        return self


class BlueprintSectionInput(BaseModel):
    section_code: str = Field(..., min_length=1, max_length=40)
    title: str = Field(..., min_length=2, max_length=160)
    question_type: str = Field(..., min_length=2, max_length=80)
    total_questions: int = Field(..., ge=1, le=200)
    questions_to_answer: int = Field(..., ge=1, le=200)
    marks_per_question: int = Field(..., ge=1, le=100)
    has_internal_choice: bool = False
    is_compulsory: bool = True
    instructions: str | None = None
    order_index: int = Field(default=0, ge=0)

    @model_validator(mode="after")
    def validate_counts(self) -> "BlueprintSectionInput":
        if self.questions_to_answer > self.total_questions:
            raise ValueError(
                f"Section '{self.section_code}': questions_to_answer cannot exceed total_questions."
            )
        return self


class BlueprintSectionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    blueprint_id: int
    section_code: str
    title: str
    question_type: str
    total_questions: int
    questions_to_answer: int
    marks_per_question: int
    section_marks: int
    has_internal_choice: bool
    is_compulsory: bool
    instructions: str | None = None
    order_index: int


def _validate_percentage_dict(name: str, mapping: dict[str, int] | None) -> None:
    if mapping is None:
        return
    if not mapping:
        raise ValueError(f"{name} cannot be empty when provided.")
    for key, val in mapping.items():
        if val < 0 or val > 100:
            raise ValueError(f"{name} value for '{key}' must be between 0 and 100.")
    total = sum(mapping.values())
    if total != 100:
        raise ValueError(f"{name} percentages must sum to exactly 100 (got {total}).")


class BlueprintCreateRequest(BaseModel):
    board_id: int
    class_id: int
    subject_id: int
    syllabus_id: int | None = None
    name: str = Field(..., min_length=3, max_length=200)
    exam_type: ExamType = "custom_practice"
    academic_year: str = Field(..., min_length=4, max_length=20)
    total_marks: int = Field(..., ge=1, le=500)
    duration_minutes: int = Field(..., ge=10, le=480)
    is_official: bool = False
    source_name: str | None = Field(default=None, max_length=200)
    source_url: str | None = Field(default=None, max_length=500)
    license_type: LicenseType = "official_public"
    instructions: str | None = None
    difficulty_distribution: dict[str, int] | None = None
    competency_distribution: dict[str, int] | None = None
    chapter_constraints: list[ChapterConstraintItem] | None = None
    sections: list[BlueprintSectionInput] = Field(..., min_length=1)

    @field_validator("name", "academic_year")
    @classmethod
    def strip_text(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be empty.")
        return cleaned

    @model_validator(mode="after")
    def validate_blueprint_math(self) -> "BlueprintCreateRequest":
        computed_marks = sum(
            s.questions_to_answer * s.marks_per_question for s in self.sections
        )
        if computed_marks != self.total_marks:
            raise ValueError(
                f"Section marks sum to {computed_marks}, which does not match total_marks ({self.total_marks})."
            )
        _validate_percentage_dict("difficulty_distribution", self.difficulty_distribution)
        _validate_percentage_dict("competency_distribution", self.competency_distribution)
        if self.is_official and not (self.source_name and self.source_name.strip()):
            raise ValueError(
                "Official blueprints must include a source_name referencing the official document."
            )
        return self


class BlueprintUpdateRequest(BaseModel):
    syllabus_id: int | None = None
    name: str | None = Field(default=None, min_length=3, max_length=200)
    exam_type: ExamType | None = None
    academic_year: str | None = Field(default=None, min_length=4, max_length=20)
    total_marks: int | None = Field(default=None, ge=1, le=500)
    duration_minutes: int | None = Field(default=None, ge=10, le=480)
    is_official: bool | None = None
    source_name: str | None = Field(default=None, max_length=200)
    source_url: str | None = Field(default=None, max_length=500)
    license_type: LicenseType | None = None
    instructions: str | None = None
    difficulty_distribution: dict[str, int] | None = None
    competency_distribution: dict[str, int] | None = None
    chapter_constraints: list[ChapterConstraintItem] | None = None
    is_active: bool | None = None
    sections: list[BlueprintSectionInput] | None = None


class BlueprintResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    board_id: int
    class_id: int
    subject_id: int
    syllabus_id: int | None = None
    board_name: str | None = None
    class_name: str | None = None
    subject_name: str | None = None
    syllabus_title: str | None = None
    name: str
    exam_type: str
    academic_year: str
    total_marks: int
    computed_section_marks: int
    marks_match: bool
    duration_minutes: int
    is_official: bool
    verification_status: str
    source_name: str | None = None
    source_url: str | None = None
    license_type: str
    instructions: str | None = None
    difficulty_distribution: dict | None = None
    competency_distribution: dict | None = None
    chapter_constraints: list | None = None
    is_active: bool
    verified_at: datetime | None = None
    created_at: datetime
    sections: list[BlueprintSectionResponse] = Field(default_factory=list)
