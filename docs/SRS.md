# Software Requirements Specification (SRS) — FemSense AI

## 1. Purpose & Academic Scope
FemSense AI is an academic healthcare technology Minimum Viable Product (B.Tech CSE) providing:
1. Private menstrual cycle & symptom tracking with evidence-grounded RAG + LLM health screening (User Health Portal).
2. Field outreach reporting, aggregate attendance, sanitary pad distribution, geotagging, and photo evidence submission (NGO Field Portal).
3. Jurisdiction-scoped NGO monitoring, activity approval/rejection, interactive mapping, SQL analytics, and formula-safe CSV export (Government Monitoring Portal).

**Non-Clinical Disclaimer:** FemSense AI is an educational demonstration prototype. It is not a clinically validated medical device and does not provide confirmed diagnoses, medication/diet plans, or guaranteed clinical safety.

## 2. Functional Requirements
- **FR-1 Authentication & RBAC:** Public registration creates `USER` accounts only (`POST /api/auth/register`). `NGO` and `GOVERNMENT` accounts are provisioned via CLI (`backend/scripts/provision_accounts.py`). HttpOnly JWT cookies + CSRF double-submit tokens + DB session revocation enforce session security.
- **FR-2 User Health Portal:** Profile management with backend BMI calculation and minor-data safeguard (real under-18 storage blocked unless `ALLOW_REAL_MINOR_DATA=true`; synthetic adolescent demo cases allowed); cycle CRUD with overlap guard and dynamic chronological recalculation; symptom CRUD (`present`/`absent`/`unknown`); consent records; permanent account & data deletion.
- **FR-3 RAG & AI Screening:** Ingest verified WHO/NHS/NICHD/NICE documents into ChromaDB with local embeddings; run deterministic red-flag safety checks first; verify informed consent; query configured LLM (`GeminiProvider` via `google-genai`) with strictly de-identified data; validate JSON schema and verify every cited `source_id` against retrieved documents.
- **FR-4 NGO Field Portal:** Activity lifecycle (`DRAFT` → `PENDING` → `APPROVED` / `REJECTED`), aggregate & consented adult attendance (minor-PII prohibited), deduplicated pad distribution records, browser geolocation + manual map picker, EXIF-stripped image upload.
- **FR-5 Government Monitoring Portal:** Jurisdiction filtering (`assigned_state` / `assigned_district`), dashboard separating approved vs. unverified stats, transactional approve/reject with `verification_logs`, interactive Leaflet map, SQL-aggregated reports without join double-counting, formula-injection-safe CSV export.

## 3. Non-Functional & Privacy Requirements
- Strict physical & logical database separation: `femsense_health` vs. `femsense_welfare`, enforced via separate MySQL users, SQLAlchemy engines, session factories, and Alembic configs.
- Zero custom ML training, zero synthetic patient datasets, zero OTP auth, zero complaint portal, zero doctor appointment booking.
- Protection against SQL injection, XSS/CSRF, CSV formula injection, EXIF GPS leakage, and prompt injection.
