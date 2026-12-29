from datetime import datetime, timezone

from sqlalchemy import DateTime, ForeignKey, Integer, JSON, String
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class GeneratedPaper(Base):
    __tablename__ = "generated_papers"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    syllabus_id: Mapped[int] = mapped_column(ForeignKey("syllabuses.id"))
    blueprint_id: Mapped[int] = mapped_column(ForeignKey("examination_blueprints.id"))
    title: Mapped[str] = mapped_column(String(250))
    content: Mapped[dict] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
