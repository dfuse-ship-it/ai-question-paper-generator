"""Application configuration loaded from environment variables.

Keeping all settings in one place makes the project easier to understand
and ensures secret keys are never hardcoded in source code.
"""

import os
import secrets
from functools import lru_cache
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parents[2]
DATA_DIR = BACKEND_DIR / "data"

# Load backend/.env if present (never committed to Git).
load_dotenv(BACKEND_DIR / ".env")


def _load_or_create_dev_jwt_secret() -> str:
    """Return a stable local dev secret when JWT_SECRET_KEY is not set in .env."""
    env_secret = os.getenv("JWT_SECRET_KEY", "").strip()
    if env_secret:
        return env_secret

    app_env = os.getenv("APP_ENV", "development").strip().lower()
    if app_env == "production":
        raise RuntimeError("JWT_SECRET_KEY must be set in production environments.")

    DATA_DIR.mkdir(parents=True, exist_ok=True)
    secret_file = DATA_DIR / ".dev_jwt_secret"
    if secret_file.exists():
        stored = secret_file.read_text(encoding="utf-8").strip()
        if stored:
            return stored

    generated = secrets.token_urlsafe(48)
    secret_file.write_text(generated, encoding="utf-8")
    print(
        "[config] JWT_SECRET_KEY not set in backend/.env. "
        "Generated a local development secret in backend/data/.dev_jwt_secret."
    )
    return generated


class Settings:
    """Simple, readable configuration object for the FastAPI backend."""

    def __init__(self) -> None:
        self.app_name: str = "AI Question Paper Generator API"
        self.app_env: str = os.getenv("APP_ENV", "development").strip().lower()

        # Database:
        # In production (or when PostgreSQL/Supabase is ready), set DATABASE_URL in backend/.env.
        # For beginner local setup without PostgreSQL installed, we fall back to SQLite.
        default_sqlite_path = (DATA_DIR / "app.db").as_posix()
        raw_db_url = os.getenv("DATABASE_URL", "").strip()
        self.database_url: str = raw_db_url or f"sqlite:///{default_sqlite_path}"
        self.is_sqlite: bool = self.database_url.startswith("sqlite")

        # Authentication
        self.jwt_secret_key: str = _load_or_create_dev_jwt_secret()
        self.jwt_algorithm: str = "HS256"
        self.access_token_expire_minutes: int = int(
            os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "10080")  # 7 days for local dev convenience
        )

        # CORS: comma-separated list of allowed frontend origins
        raw_origins = os.getenv("CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000")
        self.cors_origins: list[str] = [
            origin.strip() for origin in raw_origins.split(",") if origin.strip()
        ]

        # AI provider (used by the existing /generate-paper endpoint and Phase 5 engine)
        self.gemini_api_key: str = os.getenv("GEMINI_API_KEY", "").strip()
        self.gemini_model: str = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip() or "gemini-2.5-flash"
        self.embedding_model_path = os.getenv("EMBEDDING_MODEL_PATH", "").strip()
        self.trend_weights = {
            "frequency": float(os.getenv("TREND_WEIGHT_FREQUENCY", "0.4")),
            "marks": float(os.getenv("TREND_WEIGHT_MARKS", "0.25")),
            "recency": float(os.getenv("TREND_WEIGHT_RECENCY", "0.2")),
            "formats": float(os.getenv("TREND_WEIGHT_FORMATS", "0.15")),
        }


@lru_cache
def get_settings() -> Settings:
    """Create and cache a single Settings instance."""
    return Settings()

