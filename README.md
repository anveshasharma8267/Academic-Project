# FemSense AI — Intelligent Menstrual Health & Public Health Monitoring Platform

**Tagline:** *Empowering Menstrual Health Through Intelligent Technology.*

FemSense AI is an end-to-end B.Tech academic healthcare technology MVP featuring:
1. **User Health Portal** — Private personal menstrual cycle tracking, symptom logging, health profile with backend BMI calculation, and evidence-grounded RAG + Gemini AI screening across PCOS (including PCOD), Endometriosis, and Uterine Fibroids.
2. **NGO Field Portal** — Welfare activity creation & drafts, aggregate/consented attendance tracking (blocking minor PII), sanitary pad distribution logs, browser GPS/manual Leaflet geotagging, and EXIF-stripped photo evidence upload.
3. **Government Monitoring Portal** — Jurisdiction-scoped monitoring, transactional approval/rejection with verification audit logs, interactive filterable OpenStreetMap views, SQL-aggregated reports, and formula-injection-safe CSV export.

> **Academic & Clinical Disclaimer:** FemSense AI is an educational demonstration prototype. It is **not** a clinically validated medical device, does **not** diagnose conditions or prescribe medication/diet plans, and does **not** guarantee medical safety. Always consult a qualified healthcare professional.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Lucide Icons, Recharts, React Hook Form, Zod, Leaflet + OpenStreetMap |
| **Backend** | Python 3.10+, FastAPI, Uvicorn, Pydantic v2, Pydantic Settings, SQLAlchemy 2.x, PyMySQL, Alembic, PyJWT, Argon2 (`pwdlib`) |
| **Databases** | MySQL 8.0 / 8.4 LTS (`InnoDB`, `utf8mb4` across isolated `femsense_health` & `femsense_welfare` DBs) + MySQL Workbench |
| **AI & RAG** | Google Gen AI SDK (`google-genai`, configurable `LLMProvider` adapter), ChromaDB persistent vector store, local ONNX embeddings (`all-MiniLM-L6-v2`), Deterministic Safety Engine |
| **Testing** | Pytest, HTTPX, Vitest, Playwright |

---

## System Architecture & Privacy Isolation
- **Database A (`femsense_health`)**: Strictly isolated personal user profiles, cycles, symptoms, consents, sessions, and AI assessments. Accessible only via `USER` credentials (`femsense_health_app`).
- **Database B (`femsense_welfare`)**: NGO organizations, NGO worker accounts, government official accounts, activities, aggregate attendance, distributions, photo evidence, and verification logs (`femsense_welfare_app`).
- **ChromaDB (`backend/vector_store/`)**: Contains **only** verified public medical guidelines (WHO, NHS, NIH/NICHD, NICE). Personal user records are never stored in ChromaDB.
- **Indian Privacy & Minor-Data Safeguards:** Real under-18 health data storage (`ALLOW_REAL_MINOR_DATA=false`) and minor participant PII in NGO attendance are disabled by default until verified guardian consent and child-data safeguarding workflows (aligned with India's DPDP Act principles) are implemented and reviewed.

---

## Project Structure

```text
FemsenseAI/
├── frontend/                  # Next.js App Router application
├── backend/
│   ├── app/                   # FastAPI routes, SQLAlchemy models, services, middleware
│   ├── knowledge_base/        # Verified public medical documents + manifest.json
│   ├── vector_store/          # Persistent ChromaDB collection
│   ├── uploads/               # Local EXIF-stripped evidence storage
│   ├── scripts/               # DB init, JWT generator, demo seeder, provisioning, RAG ingestion
│   ├── sql/                   # create_databases.sql & schema.sql (MySQL Workbench compatible)
│   ├── alembic_health/        # Alembic migrations for femsense_health
│   ├── alembic_welfare/       # Alembic migrations for femsense_welfare
│   └── tests/                 # Automated Pytest suite
├── docs/                      # SRS, Architecture, ER Diagram, Schema, API, RAG, Medical Sources, Test Report
├── docker-compose.yml
└── README.md
```

---

## Local Setup Instructions (Windows PowerShell)

### 1. Prerequisites
- **Python 3.10 / 3.11+** (`python --version`)
- **Node.js 20+ & npm** (if `node` is not in PATH, prepend `C:\Program Files\nodejs`):
  ```powershell
  $env:PATH = "C:\Program Files\nodejs;" + $env:PATH
  node -v; npm -v
  ```
- **MySQL Server 8.0 / 8.4 LTS** running on port `3306` (`Get-Service MySQL*`) + **MySQL Workbench**.

### 2. MySQL Server & Workbench Setup
1. Open **MySQL Workbench** (or run `mysql -u root -p` in terminal).
2. Open [`backend/sql/create_databases.sql`](backend/sql/create_databases.sql).
3. Replace `'CHANGE_ME_HEALTH_STRONG_PASSWORD'` and `'CHANGE_ME_WELFARE_STRONG_PASSWORD'` with strong local passwords.
4. Execute the script to create:
   - `femsense_health` & `femsense_welfare` (application databases)
   - `femsense_health_test` & `femsense_welfare_test` (isolated test databases)
   - Least-privilege accounts `'femsense_health_app'@'localhost'` and `'femsense_welfare_app'@'localhost'`.
5. *(Optional)* Inspect [`backend/sql/schema.sql`](backend/sql/schema.sql) in MySQL Workbench; Alembic migrations below act as the authoritative schema creator.

### 3. Backend Virtual Environment & Dependencies
```powershell
cd c:\Users\Admin\Desktop\FemsenseAI\backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

### 4. Environment Configuration & JWT Secret
Generate a secure JWT secret and scaffold `backend/.env`:
```powershell
cd c:\Users\Admin\Desktop\FemsenseAI\backend
.\.venv\Scripts\python.exe scripts\generate_jwt_secret.py
```
Edit `backend/.env` and set:
- `MYSQL_HEALTH_PASSWORD=<your femsense_health_app password>`
- `MYSQL_WELFARE_PASSWORD=<your femsense_welfare_app password>`
- `GEMINI_API_KEY=<your Google AI Studio Gemini API key>` *(get a free/paid key from https://aistudio.google.com/apikey; without it, the rest of the app runs normally and live AI assessments safely report `unavailable`)*
- `LLM_MODEL=gemini-3.1-flash-lite` (or another active Gemini model ID)

Create `frontend/.env.local` from `frontend/.env.example`:
```powershell
Copy-Item c:\Users\Admin\Desktop\FemsenseAI\frontend\.env.example c:\Users\Admin\Desktop\FemsenseAI\frontend\.env.local
```

### 5. Verify Connections & Run Alembic Migrations (or `init_database.py`)
```powershell
cd c:\Users\Admin\Desktop\FemsenseAI\backend
.\.venv\Scripts\python.exe scripts\verify_connections.py
.\.venv\Scripts\python.exe scripts\init_database.py
```
Or run Alembic explicitly:
```powershell
.\.venv\Scripts\python.exe -m alembic -c alembic_health.ini upgrade head
.\.venv\Scripts\python.exe -m alembic -c alembic_welfare.ini upgrade head
```

### 6. Medical Knowledge Base & ChromaDB Indexing
Verified documents are stored in `backend/knowledge_base/`. To re-fetch or rebuild the persistent ChromaDB vector index:
```powershell
cd c:\Users\Admin\Desktop\FemsenseAI\backend
.\.venv\Scripts\python.exe scripts\ingest_documents.py --rebuild
```

### 7. Create Demo Accounts (Development Only) or Provision Privileged Accounts
Seed fictional demo accounts across all 3 portals (prints randomly generated secure credentials to terminal; never creates fake AI assessments):
```powershell
cd c:\Users\Admin\Desktop\FemsenseAI\backend
.\.venv\Scripts\python.exe scripts\seed_demo.py
```
To provision additional NGO or Government accounts manually:
```powershell
.\.venv\Scripts\python.exe scripts\provision_accounts.py ngo --help
.\.venv\Scripts\python.exe scripts\provision_accounts.py government --help
```

### 8. Start Backend & Frontend Servers
**Terminal 1 — FastAPI Backend (http://localhost:8000):**
```powershell
cd c:\Users\Admin\Desktop\FemsenseAI\backend
.\.venv\Scripts\uvicorn.exe app.main:app --reload --host 127.0.0.1 --port 8000
```
- Swagger Docs: http://localhost:8000/docs
- OpenAPI Spec: http://localhost:8000/openapi.json

**Terminal 2 — Next.js Frontend (http://localhost:3000):**
```powershell
$env:PATH = "C:\Program Files\nodejs;" + $env:PATH
cd c:\Users\Admin\Desktop\FemsenseAI\frontend
npm install
npm run dev
```

---

## Testing Commands
**Backend Pytest Suite:**
```powershell
cd c:\Users\Admin\Desktop\FemsenseAI\backend
.\.venv\Scripts\pytest.exe -v
```
*(MySQL integration tests automatically target `femsense_health_test` and `femsense_welfare_test` and skip if runtime DB credentials are absent in `.env`. Live Gemini API test runs when `GEMINI_API_KEY` is configured.)*

**Frontend Typecheck, Unit Tests & Playwright E2E:**
```powershell
$env:PATH = "C:\Program Files\nodejs;" + $env:PATH
cd c:\Users\Admin\Desktop\FemsenseAI\frontend
npm run typecheck
npm run test:unit
npm run build
npx playwright test
```

---

## Deployment Notes (Vercel + Render + Managed MySQL)
- **Frontend (Vercel):** Deploy `frontend/` with `NEXT_PUBLIC_API_URL=https://<your-render-backend>.onrender.com`.
- **Backend (Render):** Deploy `backend/` with `ENVIRONMENT=production`, managed MySQL connection URLs (`HEALTH_DATABASE_URL`, `WELFARE_DATABASE_URL` with TLS), `JWT_SECRET_KEY`, `GEMINI_API_KEY`, `FRONTEND_URL=https://<your-vercel-app>.vercel.app`, and a persistent disk mounted for `/app/uploads` and `/app/vector_store` (or run `python scripts/ingest_documents.py --rebuild` during build/startup).
- **Local Docker Compose:** Configure `backend/.env` and run `docker compose up --build`.

---

## Troubleshooting
- **`node` not recognized in PowerShell:** Prepend `C:\Program Files\nodejs` to `PATH`.
- **PyMySQL `Cryptography is required` / `caching_sha2_password` error:** Ensure `cryptography` is installed inside `backend/.venv`.
- **MySQL 1045 Access Denied:** Verify `backend/sql/create_databases.sql` was executed with your chosen passwords matching `backend/.env`.
- **AI Assessment returns `unavailable`:** Configure a valid `GEMINI_API_KEY` in `backend/.env` and ensure ChromaDB was indexed (`scripts/ingest_documents.py`).
