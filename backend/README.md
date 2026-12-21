# StudyMind AI — Complete Backend

Production-oriented REST API backend for **StudyMind AI**, built with Python 3.12+, FastAPI, **Firebase Authentication**, **Supabase (Postgres + Storage)**, Groq LLM inference, PyMuPDF + OCR, Sentence Transformers, FAISS, Scikit-learn, and ReportLab. Supports both **React.js** web and **React Native** mobile clients.

---

## 1. Architecture Overview

- **API Layer** (`app/api/v1/`): 16 modular FastAPI routers under `/api/v1` with standardized response envelopes and Firebase token auth.
- **Guardrail Engine** (`app/guardrails/`): Strict 7-step study-only filter combining normalization, deterministic rules, prompt-injection & multi-turn split-attack detection, local TF-IDF + Logistic Regression intent classification, optional Groq fallback, output secret-leak checking, and privacy-safe audit logging.
- **Groq AI Client** (`app/ai/groq_client.py`): Async SDK wrapper with configurable model (`GROQ_MODEL`), timeouts, exponential-backoff retries, structured JSON parsing, and centralized prompts in `app/ai/prompts/study_assistant.py`.
- **RAG Engine** (`app/rag/`): PyMuPDF + optional Tesseract OCR extraction, prompt-injection document sanitization, page-preserving chunking, local `all-MiniLM-L6-v2` embeddings, and **user-scoped persistent FAISS indexes** preventing cross-user retrieval.
- **Auth & Data Layer** (`app/database/`): Firebase Admin SDK verifies ID tokens (`firebase.py`). **Supabase Postgres + private Storage** (`supabase_client.py`) stores all records and uploaded PDFs server-side via typed repositories with RLS enabled.
- **Services Layer** (`app/services/`): Syllabus analyzer, versioned semester timetable planner & missed-session rescheduler, smart notes + PDF export, collaborative study rooms, React Flow concept maps, Judge0-isolated coding practice lab, zero-fabricated-URL resource finder, academic portfolio, question paper analyzer (TF-IDF similarity grouping), transparent study partner matching, and ReportLab academic reports.
- **ML Engine** (`app/ml/`): Intent classifier prepare/train/evaluate pipeline, performance regression model comparison (Linear vs Random Forest vs Gradient Boosting), and topic mastery recommendation engine.
- **Background Worker** (`app/workers/`): Supabase-backed persistent job queue with controlled retries (`python -m app.workers.runner`).

---

## 2. Prerequisites & Setup

### Prerequisites
- Python **3.12+**
- Firebase project with Authentication, Cloud Firestore, and Cloud Storage enabled
- Groq API key (`GROQ_API_KEY`)
- *(Optional)* Tesseract OCR installed for scanned PDF fallback
- *(Optional)* Judge0 endpoint for isolated coding lab execution
- *(Optional)* Tavily or Serper API key for live web links in the Resource Finder

### Virtual Environment & Dependencies
```bash
cd backend
python -m venv .venv

# Windows PowerShell
.\.venv\Scripts\Activate.ps1

# Linux / macOS
source .venv/bin/activate

pip install --upgrade pip
pip install -r requirements.txt
```

### Environment Configuration
```bash
copy .env.example .env   # Windows
cp .env.example .env     # Linux/macOS
```

Key environment variables:
- `GROQ_API_KEY` — Groq secret key (never sent to clients)
- `GROQ_MODEL` — e.g. `llama-3.3-70b-versatile`
- `GROQ_TIMEOUT` / `GROQ_MAX_RETRIES`
- `FIREBASE_PROJECT_ID`, `GOOGLE_APPLICATION_CREDENTIALS` (Firebase Authentication only)
- `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET` (Postgres + Storage)
- Run [supabase_schema.sql](supabase_schema.sql) once in **Supabase Dashboard → SQL Editor** to create all tables, indexes, RLS, and the private `studymind-files` storage bucket.
- `JUDGE0_BASE_URL`, `JUDGE0_API_KEY`, `JUDGE0_API_HOST` (for Coding Lab execution)
- `SEARCH_PROVIDER` (`tavily` or `serper`), `SEARCH_API_KEY` (optional verified links)
- `CORS_ORIGINS` — comma-separated web origins

### Train & Evaluate Local Intent Classifier
```bash
python -m app.ml.prepare_intent_data
python -m app.ml.train_intent_classifier
python -m app.ml.evaluate_intent_classifier
```
> **Note:** The starter CSV datasets (`data/intent_training.csv` and `data/intent_test.csv`) are initial examples for bootstrapping. Expand them with reviewed real examples before relying on ML decisions alone. Deterministic rules remain active even when no trained model exists.

---

## 3. Running the Backend

### API Server
```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```
Interactive OpenAPI docs: **http://localhost:8000/docs**

### Background Worker
```bash
python -m app.workers.runner
```

### Docker Compose
```bash
docker compose up --build
```

---

## 4. API Response Standard

Success:
```json
{
  "success": true,
  "message": "Operation completed successfully",
  "data": {},
  "error": null
}
```

Error:
```json
{
  "success": false,
  "message": "Request could not be completed",
  "data": null,
  "error": {
    "code": "VALIDATION_ERROR",
    "details": "Invalid request"
  }
}
```

---

## 5. Endpoint Summary (`/api/v1`)

| Module | Endpoints |
|---|---|
| Health (public) | `GET /`, `GET /health` |
| Auth | `POST /auth/verify`, `GET /auth/me` |
| Users & ML | `GET /users/profile`, `PUT /users/profile`, `POST /users/subjects`, `GET /users/subjects`, `GET /users/recommendations`, `POST /users/predict-performance` |
| Syllabus | `POST /syllabus/upload`, `POST /syllabus/analyze`, `GET /syllabus/{id}`, `PUT /syllabus/{id}` |
| Semester Planner | `POST /semester/generate`, `GET /semester/current`, `POST /semester/reschedule` |
| Smart Notes | `POST /notes/upload`, `POST /notes/generate`, `GET /notes`, `GET /notes/{id}`, `GET /notes/{id}/export`, `DELETE /notes/{id}` |
| Study Rooms | `POST /rooms`, `GET /rooms`, `POST /rooms/join`, `POST /rooms/invite`, `GET /rooms/{id}`, `POST /rooms/{id}/goals`, `GET /rooms/{id}/progress` |
| Concept Maps | `POST /concept-maps/generate`, `GET /concept-maps`, `GET /concept-maps/{id}` |
| Coding Lab | `POST /coding/generate`, `POST /coding/submit`, `GET /coding/history`, `POST /coding/explain` |
| Resources | `POST /resources/recommend`, `GET /resources`, `POST /resources/save` |
| Portfolio | `GET /portfolio`, `PUT /portfolio`, `POST /portfolio/projects`, `POST /portfolio/certificates`, `GET /portfolio/export` |
| Question Papers | `POST /question-papers/upload`, `POST /question-papers/analyze`, `GET /question-papers/{id}/analysis` |
| Study Partners | `POST /partners/profile`, `GET /partners/recommendations`, `POST /partners/request`, `POST /partners/accept` |
| Reports | `GET /reports/weekly`, `GET /reports/monthly`, `POST /reports/generate`, `GET /reports/{id}/download` |
| AI Tutor & RAG | `POST /tutor/chat`, `POST /tutor/quiz`, `POST /tutor/index-document`, `DELETE /tutor/documents/{id}` |
| Guardrails | `POST /guardrails/check`, `GET /guardrails/policy`, `POST /guardrails/feedback` |
| Jobs | `GET /jobs/{job_id}` |

---

## 6. Firestore Collections

`users`, `subjects`, `topics`, `syllabuses`, `semester_plans`, `study_sessions`, `notes`, `study_rooms`, `room_members`, `room_goals`, `concept_maps`, `coding_challenges`, `coding_submissions`, `learning_resources`, `portfolios`, `certificates`, `question_papers`, `question_analysis`, `study_partner_profiles`, `study_matches`, `academic_reports`, `ai_conversations`, `ai_messages`, `ai_guardrail_logs`, `learning_profiles`, `notifications`, `background_jobs`.

Deploy composite indexes using `firestore.indexes.json`:
```bash
firebase deploy --only firestore:indexes
```

---

## 7. Running Tests

```bash
pytest -v
```
Tests mock Firebase and Groq calls to run offline without consuming API quota.

---

## 8. Security Checklist

- Every endpoint except `/` and `/health` requires a verified Firebase ID token.
- Ownership checks prevent cross-user Firestore and FAISS vector retrieval.
- User IDs in request bodies are never trusted as proof of identity.
- PDF uploads validate extension, content type, size, and `%PDF-` magic bytes.
- Indirect prompt injection inside PDFs/documents is sanitized prior to LLM and RAG calls.
- User code is executed only via an isolated Judge0 provider — never inside FastAPI.
- Secrets (`GROQ_API_KEY`, service account JSON) are loaded strictly from environment variables and redacted from logs.
- Resource finder strips LLM-emitted URLs so links come only from configured trusted search providers.
