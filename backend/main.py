"""FastAPI entry point for the AI Question Paper Generation Platform."""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import (
    admin_curriculum,
    auth,
    blueprints,
    curriculum,
    dashboard,
    health,
    pyq,
    syllabuses,
)
from app.api.routes import papers
from app.api.routes import templates
from app.models.generated import GeneratedPaper
from app.core.config import get_settings
from app.db.seed import seed_initial_metadata
from app.db.session import SessionLocal, init_db
from app.schemas.legacy_paper import GeneratePaperRequest, GeneratePaperResponse
from app.services.legacy_gemini import generate_legacy_paper

settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Initialize database tables and seed basic board metadata on startup."""
    init_db()
    with SessionLocal() as db:
        seed_initial_metadata(db)
    yield


app = FastAPI(
    title=settings.app_name,
    version="0.3.0",
    description=(
        "Verified curriculum management, PDF PYQ analysis, structured question "
        "selection, AI-assisted practice drafts, paper assembly, validation, and PDF export."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Phase 1 routers
app.include_router(health.router)
app.include_router(auth.router)
app.include_router(curriculum.router)
app.include_router(dashboard.router)

# Phase 2 routers
app.include_router(admin_curriculum.router)
app.include_router(syllabuses.router)
app.include_router(blueprints.router)

# Phase 3 routers
app.include_router(pyq.router)
app.include_router(papers.router)
app.include_router(templates.router)


@app.post("/generate-paper", response_model=GeneratePaperResponse, tags=["Legacy Prototype"])
def generate_paper(payload: GeneratePaperRequest) -> GeneratePaperResponse:
    """Preserved early prototype endpoint; use /api/papers for the full syllabus-aware engine."""
    return generate_legacy_paper(payload)

