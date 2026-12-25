"""Pydantic schemas for boards, classes, subjects, and dashboard summary."""

from pydantic import BaseModel, ConfigDict


class BoardResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    code: str
    name: str
    short_name: str
    region: str
    description: str | None = None
    is_prototype_default: bool
    is_active: bool


class ClassResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    board_id: int
    level: int
    name: str
    is_active: bool


class SubjectResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    board_id: int
    class_id: int
    code: str
    name: str
    description: str | None = None
    has_verified_syllabus: bool
    has_verified_blueprint: bool
    pyq_count: int
    is_active: bool


class SelectedCurriculumSummary(BaseModel):
    board: BoardResponse | None = None
    school_class: ClassResponse | None = None
    subject: SubjectResponse | None = None


class DashboardSummaryResponse(BaseModel):
    """Real Phase 1 dashboard data backed by the database."""

    user_name: str
    user_role: str
    supported_boards_count: int
    selected_curriculum: SelectedCurriculumSummary
    pyq_papers_uploaded: int
    generated_papers_count: int
    verified_syllabuses_count: int
    verified_blueprints_count: int
    recent_papers: list[dict]
    database_engine: str
    current_phase: int
    data_status_notice: str
