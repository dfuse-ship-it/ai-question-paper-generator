# AI Question Paper Generator

AI-powered question paper generation platform for Indian school students (Next.js, FastAPI, Supabase, Gemini API).

## Project Structure

```text
ai-question-paper-generator/
├── frontend/   # Next.js app (TypeScript, Tailwind CSS)
└── backend/    # FastAPI service (Python)
```

## Prerequisites

- **Node.js** (LTS or newer) and **npm**
- **Python** 3.10+ and **pip**

## Setup Instructions

### 1. Frontend (`frontend/`)

```bash
cd frontend
npm install
npm run dev
```

The frontend will be available at http://localhost:3000.

Other useful scripts:

```bash
npm run build   # Build for production
npm run start   # Start production server
npm run lint    # Run ESLint
```

### 2. Backend (`backend/`)

```bash
cd backend
python -m venv venv
```

Activate the virtual environment:

- **Windows (PowerShell):**
  ```powershell
  .\venv\Scripts\Activate.ps1
  ```
- **Windows (Command Prompt):**
  ```cmd
  venv\Scripts\activate.bat
  ```
- **macOS / Linux:**
  ```bash
  source venv/bin/activate
  ```

Install dependencies and start the server:

```bash
pip install -r requirements.txt
uvicorn main:app --reload
```

The API will be available at http://127.0.0.1:8000.

- Health check: http://127.0.0.1:8000/health (`{"status": "ok"}`)
- Interactive API docs: http://127.0.0.1:8000/docs
