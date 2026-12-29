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
    from app.models import blueprint, curriculum, pyq, syllabus, user  # noqa: F401

    Base.metadata.create_all(bind=engine)


def get_db() -> Generator[Session, None, None]:
    """Yield a database session per request and always close it afterwards."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
