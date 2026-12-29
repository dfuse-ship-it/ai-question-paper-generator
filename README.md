# PaperForge

A full-stack question paper workspace for Indian school curricula. The backend uses FastAPI, SQLAlchemy and Python. The frontend uses Next.js, React and TypeScript. PostgreSQL is supported through psycopg, with SQLite as the local default.

## Start locally on Windows

Install Python 3.10+, Node.js 20.9+ and [uv](https://docs.astral.sh/uv/). From the repository root, open a PowerShell terminal for the backend.

```powershell
cd backend
uv sync
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
uv run uvicorn main:app --reload
```

Open another terminal for the frontend.

```powershell
cd frontend
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm ci
npm run dev
```

Open [PaperForge](http://localhost:3000). The [API documentation](http://127.0.0.1:8000/docs) lists the endpoints.

## First paper

1. Register a student account. To manage curricula, create an administrator from the backend terminal with `uv run python -m app.cli create-admin --name "Admin" --email admin@example.com --password "ChooseYourOwnPassword"`.
2. For a ready-to-use **fictional demonstration**, run `uv run python -m app.cli seed-demo` from `backend`. Select **Demonstration Practice Board** in Generate Question Paper. This creates an original practice syllabus, custom blueprint and reviewed practice templates. It creates no PYQs or official statistics.
3. For real curricula, use the administrator panel to create or import a sourced syllabus, add chapters and concepts, and verify it. Create a matching blueprint with its academic year and section rules. Only mark a blueprint official when supported by the cited examination document.
4. Upload PDFs under **PYQ Upload & Review**, select their source and license, review extracted questions and approve them, then verify the paper. Scanned documents use Gemini vision when configured. Without it, add questions manually.
5. Add original questions in **Practice Templates** and approve them, or generate from approved PYQs. Select the matching syllabus, blueprint and chapters on the generation page. Optionally enable AI to fill shortages.

No official syllabus, blueprint or PYQ is bundled. Tamil Nadu, CBSE and ICSE start as separate directory entries. Real documents and verification are required to use their official configurations. Upload only material you are permitted to use.

## How selection works

The engine filters by verified curriculum, active chapters, section question type and marks. It selects reviewed PYQs first, then approved practice templates, and can request original Gemini drafts for shortages. It considers chapter coverage, source diversity, historical signals and target difficulty and competency distributions. Chapter limits and section structure are checked before saving. If constraints cannot be met, the application reports the problem.

Historical statistics use approved questions from verified, non-private papers mapped to the selected syllabus. Frequency and marks are normalized by the number of papers per year and then across years. Trend scores combine frequency, marks, recency and format variety. These describe the uploaded dataset and do not predict future examinations.

Generated papers include source labels, explanations, answer keys and validation warnings. Download the paper, answer key or selection analysis as a PDF. Answers in source documents or AI drafts may need teacher review. Structural validation cannot guarantee factual or mathematical correctness. For compulsory papers, students can record per-question self-assessed marks and view chapter progress. Optional sections require teacher assessment.

## Configuration

Edit `backend/.env` before starting the API.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Leave blank for SQLite or use `postgresql+psycopg://user:password@host/database`. |
| `GEMINI_API_KEY` | Optional Gemini key for AI classification, scanned PDFs and original question drafts. |
| `GEMINI_MODEL` | Optional model identifier. |
| `EMBEDDING_MODEL_PATH` | Optional local sentence-transformers model directory. Install with `uv sync --extra embeddings`. |
| `TREND_WEIGHT_FREQUENCY`, `TREND_WEIGHT_MARKS`, `TREND_WEIGHT_RECENCY`, `TREND_WEIGHT_FORMATS` | Relative weights for historical ranking. |
| `CORS_ORIGINS` | Comma-separated frontend origins. |

Set `NEXT_PUBLIC_API_URL` in `frontend/.env.local` when using a different API address. AI requests can incur provider charges. AI generation is opt-in. Keep environment files and uploaded documents out of Git. Local uploads and the SQLite database live under `backend/data/`.

## Verification

```powershell
cd backend
uv run pytest -q
cd ../frontend
npm run lint
npm run build
```

Tests use demonstration fixtures and cover extraction, curriculum setup, selection, normalized trends, paper generation, PDF output and self-assessment. Live Gemini responses and PostgreSQL deployments require their respective configured services.

## Project layout

- `backend/app/models` contains relational data models.
- `backend/app/services` contains extraction, selection, validation, AI and trend processing.
- `backend/app/api/routes` exposes the application endpoints.
- `frontend/src/app` contains the student and administrator pages.
- `frontend/src/components` contains shared interface components.

### Tamil Nadu source discovery

The [Directorate of Government Examinations SSLC archive](https://dge.tn.gov.in/sslc.html) lists historical examination papers. The [2020 question-pattern document](https://dge.tn.gov.in/docs/hsesslc/2020/HSE_SSLC_Question_paper_pattern_2020.pdf) is historical reference material. Confirm the applicable academic year, syllabus and reuse terms before importing any material. These links do not certify a current blueprint.
