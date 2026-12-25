"""Schemas preserved for the existing POST /generate-paper endpoint."""

from pydantic import BaseModel, ConfigDict, Field, field_validator


class GeneratePaperRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    board: str = Field(..., min_length=1, examples=["CBSE"])
    class_level: str | int = Field(..., alias="class", examples=["10"])
    subject: str = Field(..., min_length=1, examples=["Science"])
    chapters: list[str] = Field(
        ..., min_length=1, examples=[["Light - Reflection and Refraction", "Electricity"]]
    )
    total_marks: int = Field(..., gt=0, examples=[40])
    question_types: list[str] = Field(
        ..., min_length=1, examples=[["MCQ", "Short Answer", "Long Answer"]]
    )

    @field_validator("board", "subject")
    @classmethod
    def strip_non_empty(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("must not be empty")
        return stripped

    @field_validator("class_level")
    @classmethod
    def validate_class_level(cls, value: str | int) -> str:
        text = str(value).strip()
        if not text:
            raise ValueError("must not be empty")
        return text

    @field_validator("chapters", "question_types")
    @classmethod
    def validate_string_list(cls, values: list[str]) -> list[str]:
        cleaned = [item.strip() for item in values if item.strip()]
        if not cleaned:
            raise ValueError("must contain at least one non-empty item")
        return cleaned


class QuestionItem(BaseModel):
    question_number: int = Field(description="Sequential question number starting at 1.")
    question_type: str = Field(
        description="Type of question, matching one of the requested question types."
    )
    chapter: str = Field(description="Chapter this question is drawn from.")
    question: str = Field(description="The question text.")
    options: list[str] | None = Field(
        default=None,
        description="Four answer choices for MCQ questions; null for non-MCQ questions.",
    )
    marks: int = Field(gt=0, description="Marks allotted to this question.")
    answer: str = Field(description="Accurate, clear model answer or marking scheme.")


class GeneratedPaperContent(BaseModel):
    title: str = Field(description="Formal title for the generated question paper.")
    questions: list[QuestionItem] = Field(
        description="Ordered list of questions whose marks sum exactly to total_marks."
    )


class GeneratePaperResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True, by_alias=True)

    title: str
    board: str
    class_level: str = Field(..., serialization_alias="class")
    subject: str
    chapters: list[str]
    total_marks: int
    questions: list[QuestionItem]
