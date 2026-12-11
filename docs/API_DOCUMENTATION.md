# REST API Documentation — FemSense AI

Interactive OpenAPI / Swagger documentation is served dynamically at `http://localhost:8000/docs` and `http://localhost:8000/openapi.json`.

## Authentication & Security Model
- **Cookies:** `POST /api/auth/login` and `POST /api/auth/register` set `femsense_access_token` (`HttpOnly`, `SameSite=Lax`) and `femsense_csrf_token` (`HttpOnly=False`).
- **CSRF Header:** Cookie-authenticated `POST`, `PUT`, `PATCH`, and `DELETE` requests require `X-CSRF-Token` matching `femsense_csrf_token`.
- **Bearer Support:** API clients and Swagger tools may also pass `Authorization: Bearer <jwt>`.

## Endpoint Reference

### System
- `GET /api/health` — Liveness check (`200 OK`).
- `GET /api/readiness` — Dual MySQL connectivity (`femsense_health`, `femsense_welfare`), ChromaDB status, and Gemini key configuration (`200 OK` or `503 Service Unavailable`).

### Authentication
- `POST /api/auth/register` — Public registration for `USER` role only (`201 Created`). Rejects extra/role fields (`422`).
- `POST /api/auth/login` — Authenticate `USER`, `NGO`, or `GOVERNMENT` (`200 OK`).
- `POST /api/auth/logout` — Revoke server-side `jti` session and clear cookies (`200 OK`).
- `GET /api/auth/me` — Return active authenticated principal and portal redirect (`200 OK` / `401`).

### User Health Portal (`ROLE=USER` only, DB: `femsense_health`)
- `GET /api/user/dashboard` — MySQL-computed summary, cycle regularity, calendar source cycles, latest assessment.
- `GET /api/user/profile`, `PUT /api/user/profile` — Profile CRUD with server-side BMI and under-18 safeguarding.
- `GET /api/user/cycles`, `POST /api/user/cycles`, `PUT /api/user/cycles/{id}`, `DELETE /api/user/cycles/{id}` — Cycle CRUD with overlap check & chronological recalculation.
- `GET /api/user/symptom-catalog`, `GET /api/user/symptoms`, `POST /api/user/symptoms`, `PUT /api/user/symptoms/{id}`, `DELETE /api/user/symptoms/{id}` — Symptom CRUD (`present` / `absent` / `unknown`).
- `GET /api/user/consent`, `POST /api/user/consent` — Informed consent grant/revoke log.
- `POST /api/user/assess-risk`, `GET /api/user/assessments`, `GET /api/user/assessments/{id}` — Execute and inspect RAG + Gemini screenings.
- `DELETE /api/user/account` — Verified permanent personal account & data deletion.

### NGO Field Portal (`ROLE=NGO` only, DB: `femsense_welfare`)
- `GET /api/ngo/dashboard` — Organization KPIs & monthly trends.
- `GET /api/ngo/profile` — NGO organization & worker profile.
- `POST /api/ngo/events`, `GET /api/ngo/events`, `GET /api/ngo/events/{id}`, `PUT /api/ngo/events/{id}` — Activity CRUD (`DRAFT` / `REJECTED` editable only).
- `POST /api/ngo/events/{id}/attendance`, `PUT /api/ngo/events/{id}/attendance/{att_id}`, `DELETE /api/ngo/events/{id}/attendance/{att_id}` — Aggregate & consented adult attendance (minor PII blocked).
- `POST /api/ngo/events/{id}/distribution` — Deduplicated sanitary pad distribution records.
- `POST /api/ngo/events/{id}/evidence`, `GET /api/ngo/evidence/{ev_id}/file` — EXIF-stripped image upload & authorized delivery.
- `POST /api/ngo/events/{id}/submit` — Submit draft/rejected event with coordinates for government review (`PENDING`).

### Government Monitoring Portal (`ROLE=GOVERNMENT` only, DB: `femsense_welfare`)
- `GET /api/gov/dashboard` — Jurisdiction-scoped KPIs distinguishing approved vs. unverified records.
- `GET /api/gov/ngos` — Registered NGOs within assigned state/district.
- `GET /api/gov/events`, `GET /api/gov/events/{id}` — Submitted activity monitoring (never exposes participant contact PII).
- `GET /api/gov/evidence/{ev_id}/file` — Jurisdiction-scoped evidence access.
- `PATCH /api/gov/events/{id}/status` — Transactional approve/reject creating `verification_logs`.
- `GET /api/gov/reports` — SQL-aggregated daily/weekly/monthly reports.
- `GET /api/gov/export` — Formula-injection-safe CSV export.
