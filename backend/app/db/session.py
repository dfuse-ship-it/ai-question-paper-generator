"""Database engine, session factory, and FastAPI dependency.

This uses SQLAlchemy ORM so the exact same models work with:
- SQLite locally (default when DATABASE_URL is not set — easy for beginners)
- PostgreSQL / Supabase (just set DATABASE_URL in backend/.env)
"""

from collections.abc import Generator

from sqlalchemy import create_engine, event
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import DATA_DIR, get_settings
from app.db.base import Base

settings = get_settings()

connect_args = {}
if settings.is_sqlite:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    connect_args = {"check_same_thread": False}

engine: Engine = create_engine(
    settings.database_url,
    connect_args=connect_args,
    pool_pre_ping=True,
)


if settings.is_sqlite:
    @event.listens_for(engine, "connect")
    def _enable_sqlite_foreign_keys(dbapi_connection, _connection_record) -> None:
        """Ensure SQLite enforces foreign key constraints like PostgreSQL does."""
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()


SessionLocal = sessionmaker(
    bind=engine,
    autocommit=False,
    autoflush=False,
    expire_on_commit=False,
)


def init_db() -> None:
    """Create database tables if they do not already exist."""
    # Import all models so SQLAlchemy registers them on Base.metadata before create_all.
    from sqlalchemy import inspect, text
    from app.models import blueprint, curriculum, pyq, syllabus, user  # noqa: F401

    Base.metadata.create_all(bind=engine)

    # Lightweight column migration for existing local databases
    insp = inspect(engine)
    if "extracted_questions" in insp.get_table_names():
        cols = {c["name"] for c in insp.get_columns("extracted_questions")}
        with engine.begin() as conn:
            if "is_out_of_syllabus" not in cols:
                conn.execute(
                    text("ALTER TABLE extracted_questions ADD COLUMN is_out_of_syllabus BOOLEAN NOT NULL DEFAULT 0")
                )
            if "syllabus_match_note" not in cols:
                conn.execute(
                    text("ALTER TABLE extracted_questions ADD COLUMN syllabus_match_note VARCHAR(255)")
                )


def get_db() -> Generator[Session, None, None]:
    """Yield a database session per request and always close it afterwards."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
