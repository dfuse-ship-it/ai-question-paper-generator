# AI Question Paper Generation Platform (PaperForge)

AI-powered question paper generation platform for Indian school students — starting with **Tamil Nadu State Board (Class 10 Science)**, while keeping **CBSE** and **ICSE** strictly separated in the database.

> **Current Status: Phase 3 Complete**
> - Phase 1: Project structure, database setup, authentication, board/class/subject directory, and student dashboard.
> - Phase 2: Administrator management for boards/classes/subjects, official syllabus & chapter uploads (manual + JSON import), verification workflow, and configurable examination blueprints.
> - Phase 3: PDF PYQ uploads (question papers & marking schemes), PyMuPDF text extraction + scanned-PDF/OCR detection, AI-assisted classification (Gemini Vision/text with deterministic Python fallback), admin question review/approval queue, and searchable student PYQ library.
> - Phases 4–6 (trend analysis, Question Selection Intelligence Engine, AI question generation, validation, and PDF export) are coming next.

## Run Locally (Windows PowerShell)

### Prerequisites

- Python 3.10 or newer
- [uv](https://docs.astral.sh/uv/getting-started/installation/) for Python dependency and environment management
- Node.js 20.9 or newer and npm
- PowerShell

### 1. Start the backend

Open a PowerShell terminal at the repository root and run:

```powershell
cd backend
uv sync
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
uv run uvicorn main:app --reload
```

`uv sync` creates and manages the backend's `.venv` and installs runtime and test dependencies from `pyproject.toml` and `uv.lock`. You do not need to activate the environment when using `uv run`. The backend uses SQLite by default and creates its local database under `backend/data/` on startup. The generated `.env` works without changes for local development. Set `GEMINI_API_KEY` in `backend/.env` to enable Gemini-assisted analysis; it is optional.

- API: http://127.0.0.1:8000
- Interactive API docs: http://127.0.0.1:8000/docs
- Health check: http://127.0.0.1:8000/health

Keep this terminal open while using the app.

### 2. Create an administrator account (optional)

Open a second PowerShell terminal at the repository root:

```powershell
cd backend
uv run python -m app.cli create-admin --name "Admin" --email admin@example.com --password "YourStrongPassword123"
```

Use the email and password you chose to sign in. Public registration creates student accounts.

### 3. Start the frontend

Open another PowerShell terminal at the repository root:

```powershell
cd frontend
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm ci
npm run dev
```

Open http://localhost:3000. The sample `.env.local` points the frontend to the local backend at `http://127.0.0.1:8000`.

### Tests and production checks

Run backend tests from the `backend/` directory (the `dev` dependency group is installed by `uv sync`):

```powershell
uv run pytest -v
```

Run frontend lint and production build from the `frontend/` directory:

```powershell
npm run lint
npm run build
```

## How to Upload & Approve PYQ Papers (Phase 3)

1. Sign in as an administrator and open **Admin Panel → PYQ Upload & Review** (`/admin/pyq`).
2. Select the Board, Class, Subject, academic year, exam type, source document name, and copyright/license type (`private_upload` documents are never shared with other students).
3. Upload a `.pdf` file and click **Analyze PDF**:
   - **Text-selectable PDF**: extracted page-by-page using **PyMuPDF**, then classified with **Gemini** (if `GEMINI_API_KEY` is configured in `backend/.env`) or the built-in deterministic Python parser.
   - **Scanned/image-only PDF**: flagged automatically as `Scanned / OCR Needed`. If `GEMINI_API_KEY` is configured, **Gemini Vision** is used; otherwise you get a clear notice and can add questions manually in the review queue.
4. Click **Review Queue** to inspect, edit inline (marks, chapter, topic, difficulty, competency, answer), approve/reject individually, or **Approve All Pending**.
5. Click **Verify Paper** to publish non-private papers and their approved questions to the student **PYQ Library** (`/pyq-library`).

## Data Honesty & Copyright Policy

- Never fabricate official syllabuses, blueprints, or previous-year papers.
- Uploaded PDFs are stored locally under `backend/data/pyq_uploads/` (gitignored).
- `private_upload` documents remain visible only to the uploader and administrators.
- Only **approved** questions from **verified** non-private papers appear in the student PYQ Library.
