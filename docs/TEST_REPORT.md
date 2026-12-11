# Test & Verification Report — FemSense AI

**Execution Date:** 2026-12-11  
**Environment:** Windows 11, Python 3.10.11 (`backend/.venv`), Node.js v26.15.0, npm 11.21.3, MySQL Community Server 8.0.44 (`MySQL80` running on port 3306), Google Gemini API (`gemini-3.1-flash-lite`).

> **Honesty & Scope Statement:** No clinical accuracy claims are derived from synthetic evaluation test cases. Every test below was executed directly after final code updates, with zero skipped tests and zero mocked overrides hiding broken live integrations.

---

## 1. Connectivity, Migrations & Medical Knowledge Ingestion
- **`scripts/verify_connections.py`:** **PASSED** (`exit code 0`)
  - `femsense_health`: `OK (connected)`
  - `femsense_welfare`: `OK (connected)`
  - `femsense_health_test`: `OK (connected)`
  - `femsense_welfare_test`: `OK (connected)`
  - `ChromaDB`: `24` chunks (`OK`)
  - `Gemini API`: `OK (model=gemini-3.1-flash-lite)`
- **`scripts/init_database.py` (Alembic Migrations):** **PASSED** (`exit code 0`)
  - `femsense_health` tables: `alembic_version`, `consent_records`, `health_assessments`, `health_audit_logs`, `health_profiles`, `health_sessions`, `menstrual_cycles`, `symptom_logs`, `users`.
  - `femsense_welfare` tables: `activities`, `alembic_version`, `attendance`, `distribution_records`, `evidence`, `government_accounts`, `ngo_accounts`, `ngo_profiles`, `verification_logs`, `welfare_audit_logs`, `welfare_sessions`.
- **`scripts/fetch_medical_sources.py` & `scripts/ingest_documents.py --rebuild`:** **PASSED** (`exit code 0`)
  - 13 official WHO / NHS UK / NIH-NICHD / NICE NG88 sources retrieved (`0` unavailable) and indexed into 24 ChromaDB chunks (`kb-2026-12-11`, `missing_files: []`).

## 2. Backend Automated Pytest Suite (`pytest -v`)
- **Outcome:** **19 PASSED, 0 SKIPPED, 0 FAILED** (`exit code 0`, duration `97.57s`)
- **MySQL Integration Tests (9/9 passed against isolated `femsense_health_test` & `femsense_welfare_test`):**
  - `test_auth_and_isolation.py`: Public registration (`USER` only, rejects elevated role payloads), duplicate email (`409`), CSRF double-submit enforcement (`403`), logout session revocation (`401`), expired JWT (`401`), and cross-portal isolation (`NGO`/`GOVERNMENT` denied `/api/user/*`, `USER` denied `/api/ngo/*` & `/api/gov/*`).
  - `test_database_constraints.py`: Verified `InnoDB` + `utf8mb4`, foreign keys, unique constraints, `CHECK` constraints, and SQL injection payload safety.
  - `test_health_portal.py`: Backend BMI (`25.00`), under-18 safeguarding block (`403`) vs. synthetic adolescent demo case, cycle overlap rejection (`409`), chronological cycle recalculation on delete, cross-user isolation (`404`), and account deletion cascade.
  - `test_ngo_and_gov_portals.py`: NGO draft/attendance/distribution/EXIF-stripped PNG upload/submit workflow, minor-group PII rejection (`422`), duplicate distribution guard (`409`), out-of-jurisdiction denial (`403`), transactional approval (`verification_logs`), non-double-counting SQL reports, and formula-injection-safe CSV export (`'=CMD`).
- **AI, RAG, Safety & Security Unit Tests (10/10 passed):**
  - `test_rag_and_ai.py`: ChromaDB persistence + duplicate-free re-ingestion, PCOS/Endometriosis/Fibroids retrieval quality, deterministic safety urgent overrides over attempted LLM downgrade, hallucinated `source_id` filtering, de-identified XML prompt verification, adolescent considerations, missing API key `unavailable` handling, and **live `GeminiProvider` + ChromaDB integration (`test_live_gemini_rag_integration` PASSED)**.
  - `test_security_and_unit_logic.py`: Argon2 hashing/JWT roundtrip, BMI & CSV formula sanitization, Pydantic schema guards, insufficient-history non-invention, and Pillow EXIF metadata stripping.

## 3. Frontend Typecheck, Unit Tests & Production Build
- `npm run typecheck` (`tsc --noEmit`): **PASSED** (`exit code 0`)
- `npm run test:unit` (`vitest run`): **3 PASSED, 0 FAILED**
- `npm run build` (`next build`): **PASSED** (`exit code 0`, 27 routes compiled)

## 4. Live Browser End-to-End Tests (`npx playwright test --reporter=list`)
- **Outcome:** **4 PASSED, 0 SKIPPED, 0 FAILED** (`exit code 0`, duration `2.2m`)
- **Executed Journeys:**
  1. Landing page branding, 3 portals, and `femsense_health` / `femsense_welfare` isolation notice (`7.7s`).
  2. Unauthenticated route protection across `/user`, `/ngo`, `/government` redirecting to `/auth/login` (`8.7s`).
  3. Full authenticated **USER Portal** journey: public registration → Health Profile (`BMI: 25.00 kg/m²`) → Period Tracker (`5 d`) → Symptom Tracker → AI Health Assessment consent grant + live ChromaDB & Gemini `Analyse My Health` rendering `Verified Medical References` → Settings permanent account cleanup (`50.8s`).
  4. Full live **NGO Field Portal** & **Government Monitoring Portal** journey: NGO login → Dashboard → My Activities → Profile → Logout → Government login → Dashboard → Pending Verification → Activity Map → Reports (`Export CSV Report`) → Logout (`31.9s`).

## 5. Defects Found & Resolved During Verification
1. Added `email-validator` (`pydantic[email]==2.12.5`) to `backend/requirements.txt` for Pydantic `EmailStr`.
2. Fixed NHS HTML metadata date truncation (`content[:32]`) in `backend/scripts/fetch_medical_sources.py` and added NICHD PCOS diagnosis source.
3. Updated default Gemini model to `gemini-3.1-flash-lite` (verified active via `client.models.list()`).
4. Updated `backend/scripts/seed_demo.py` demo addresses from `.local` (rejected by `email-validator` RFC 6762 check) to `@example.org`.
5. Configured `COOKIE_SAMESITE` cleanly (`lax` in development, `none` + `Secure` in production) and aligned E2E origin to `http://localhost:3000` matching `NEXT_PUBLIC_API_URL=http://localhost:8000`.
