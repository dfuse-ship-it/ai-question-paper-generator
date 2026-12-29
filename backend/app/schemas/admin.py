"""Pydantic schemas for admin management of boards, classes, and subjects."""

from pydantic import BaseModel, Field, field_validator


class BoardCreateRequest(BaseModel):
    code: str = Field(..., min_length=2, max_length=32)
    name: str = Field(..., min_length=2, max_length=150)
    short_name: str = Field(..., min_length=2, max_length=60)
    region: str = Field(default="India", min_length=2, max_length=100)
    description: str | None = None
    is_prototype_default: bool = False
    is_active: bool = True

    @field_validator("code")
    @classmethod
    def normalize_code(cls, value: str) -> str:
        return value.strip().upper().replace(" ", "_")

    @field_validator("name", "short_name", "region")
    @classmethod
    def strip_text(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be empty.")
        return cleaned


class BoardUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=150)
    short_name: str | None = Field(default=None, min_length=2, max_length=60)
    region: str | None = Field(default=None, min_length=2, max_length=100)
    description: str | None = None
    is_prototype_default: bool | None = None
    is_active: bool | None = None


class ClassCreateRequest(BaseModel):
    board_id: int
    level: int = Field(..., ge=1, le=12)
    name: str = Field(..., min_length=2, max_length=50)
    is_active: bool = True

    @field_validator("name")
    @classmethod
    def strip_name(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Class name cannot be empty.")
        return cleaned


class ClassUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=50)
    is_active: bool | None = None


class SubjectCreateRequest(BaseModel):
    board_id: int
    class_id: int
    code: str = Field(..., min_length=2, max_length=32)
    name: str = Field(..., min_length=2, max_length=120)
    description: str | None = None
    is_active: bool = True

    @field_validator("code")
    @classmethod
    def normalize_code(cls, value: str) -> str:
        return value.strip().upper().replace(" ", "_")

    @field_validator("name")
    @classmethod
    def strip_name(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Subject name cannot be empty.")
        return cleaned


class SubjectUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    description: str | None = None
    is_active: bool | None = None


class AdminOverviewResponse(BaseModel):
    boards_count: int
    classes_count: int
    subjects_count: int
    syllabuses_total: int
    syllabuses_verified: int
    syllabuses_draft: int
    blueprints_total: int
    blueprints_verified: int
    blueprints_draft: int
    pyq_papers_total: int = 0
    pyq_papers_verified: int = 0
    questions_pending_review: int = 0
    questions_approved: int = 0
