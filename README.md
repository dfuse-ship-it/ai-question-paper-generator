# AI Question Paper Generation Platform (PaperForge)

AI-powered question paper generation platform for Indian school students — starting with **Tamil Nadu State Board (Class 10 Science)**, while keeping **CBSE** and **ICSE** strictly separated in the database.

> **Current Status: Phase 2 Complete**
> - Phase 1: Project structure, database setup, authentication, board/class/subject directory, and student dashboard.
> - Phase 2: Administrator management for boards/classes/subjects, official syllabus & chapter uploads (manual + JSON import with blank template), verification workflow, and configurable examination blueprints with live marks validation.
> - Phases 3–6 (PDF PYQ upload & OCR, trend analysis, intelligent question selection, AI generation, validation, and PDF export) are coming next.

## Project Structure

```text
ai-question-paper-generator/
├── backend/                  # FastAPI + SQLAlchemy backend (Python)
│   ├── app/
│   │   ├── api/
│   │   │   ├── deps.py       # Auth dependencies (JWT check, admin role guard)
│   │   │   └── routes/       # health, auth, curriculum, dashboard, admin_curriculum, syllabuses, blueprints
│   │   ├── core/             # config.py, security.py (scrypt + JWT)
│   │   ├── db/               # base.py, session.py, seed.py
│   │   ├── models/           # user, curriculum, syllabus, blueprint
│   │   ├── schemas/          # Pydantic request/response validators
│   │   ├── services/         # curriculum_sync.py, legacy_gemini.py
│   │   └── cli.py            # Safe command to create an admin account
│   ├── tests/                # test_phase1.py, test_phase2.py
│   ├── .env.example
│   ├── main.py
│   ├── pytest.ini
│   └── requirements.txt
└── frontend/                 # Next.js 16 + TypeScript + Tailwind CSS
    ├── src/
    │   ├── app/
    │   │   ├── page.tsx, login/, register/
    │   │   └── (app)/
    │   │       ├── dashboard/, generate/, pyq-library/, analysis/, papers/, performance/, settings/
    │   │       └── admin/    # Overview, Boards & Subjects, Syllabuses & Chapters, Exam Blueprints
    │   ├── components/       # Sidebar, AuthGuard, AdminGuard, Icons, PhaseNotice
    │   ├── context/          # AuthContext
    │   └── lib/              # Typed API client & TypeScript types
    └── .env.example
```

## Quick Start

### 1. Backend

```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
.\venv\Scripts\uvicorn.exe main:app --reload
```

- API docs: http://127.0.0.1:8000/docs
- Health check: http://127.0.0.1:8000/health

> New Phase 2 database tables (`syllabuses`, `chapters`, `concepts`, `examination_blueprints`, `blueprint_sections`) are created automatically on startup without deleting existing accounts.

### 2. Create an Administrator Account (Required to Access `/admin`)

Public signup always creates a `student` account. Create your admin account safely via CLI:

```powershell
cd backend
.\venv\Scripts\python.exe -m app.cli create-admin --name "Admin" --email admin@example.com --password "YourStrongPassword123"
```

Sign in with that email/password in the browser and the **Admin Panel** links will appear automatically in the sidebar.

### 3. Frontend

```powershell
cd frontend
npm install
npm run dev
```

Open http://localhost:3000.

## Testing

```powershell
# Backend (Phase 1 + Phase 2)
cd backend
.\venv\Scripts\python.exe -m pytest -v

# Frontend lint + production build
cd frontend
npm run lint
npm run build
```

## Data Honesty Policy

We **never** invent official syllabuses, examination patterns, or previous-year papers. Use the **Admin Panel** to enter or import real official documents (and download the blank JSON schema template from `/admin/syllabuses`). All uploaded records start as **draft** and only become visible to students after an administrator verifies them.

## Switching to PostgreSQL / Supabase Later

1. Install the PostgreSQL driver: `pip install "psycopg[binary]"`
2. Set `DATABASE_URL=postgresql+psycopg://USER:PASSWORD@HOST:5432/DATABASE` inside `backend/.env`.
