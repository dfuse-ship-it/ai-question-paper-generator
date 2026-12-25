"""Health check endpoint verifying API and database connectivity."""

from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.db.session import get_db

router = APIRouter(tags=["Health"])


@router.get("/health")
def health_check(db: Session = Depends(get_db)) -> dict[str, str]:
    db_status = "ok"
    try:
        db.execute(text("SELECT 1"))
    except Exception:
        db_status = "error"

    settings = get_settings()
    return {
        "status": "ok" if db_status == "ok" else "degraded",
        "database": db_status,
        "database_engine": "sqlite" if settings.is_sqlite else "postgresql",
    }
