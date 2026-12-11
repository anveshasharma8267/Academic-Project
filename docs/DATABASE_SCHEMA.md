# Database Schema Documentation — FemSense AI

FemSense AI uses MySQL (`InnoDB`, `utf8mb4_unicode_ci`) across two strictly separated databases. The authoritative schema definitions live in:
- [backend/sql/create_databases.sql](../backend/sql/create_databases.sql)
- [backend/sql/schema.sql](../backend/sql/schema.sql)
- [backend/app/models/health_models.py](../backend/app/models/health_models.py) & [backend/app/models/welfare_models.py](../backend/app/models/welfare_models.py)
- Dual Alembic migrations: `backend/alembic_health/` and `backend/alembic_welfare/`

## Database A: `femsense_health`
| Table | Purpose | Key Constraints & Indexes |
|---|---|---|
| `users` | Ordinary User Portal accounts | `PK user_id`, `UNIQUE email`, `is_synthetic_demo` |
| `health_sessions` | Active/revoked JWT `jti` sessions | `PK session_id (UUID)`, `FK user_id -> users ON DELETE CASCADE` |
| `health_profiles` | Personal baseline & BMI | `UNIQUE FK user_id`, `CHECK (age BETWEEN 12 AND 48)`, `CHECK (height_cm BETWEEN 100 AND 230)`, `CHECK (weight_kg BETWEEN 25 AND 250)` |
| `menstrual_cycles` | Period history & computed cycle lengths | `IX (user_id, period_start_date)`, `CHECK (pain_severity BETWEEN 0 AND 10)`, `CHECK (period_end_date IS NULL OR period_end_date >= period_start_date)` |
| `symptom_logs` | Present/absent/unknown symptom entries | `IX (user_id, recorded_date)`, `JSON clinical_context` |
| `health_assessments` | Persisted RAG + Gemini screening output | `IX (user_id, created_at)`, JSON fields for conditions/sources/warnings |
| `consent_records` | Informed consent grant/revoke log | `IX (user_id, consent_type)` |
| `health_audit_logs` | Non-sensitive audit trail (no raw prompts) | `IX (user_id, created_at)` |

## Database B: `femsense_welfare`
| Table | Purpose | Key Constraints & Indexes |
|---|---|---|
| `ngo_profiles` | Registered NGO organizations | `UNIQUE registration_number`, `IX (state, district)` |
| `ngo_accounts` | Administratively provisioned NGO logins | `UNIQUE email`, `FK ngo_id -> ngo_profiles ON DELETE CASCADE` |
| `government_accounts` | Authorized officials with state/district scope | `UNIQUE email`, `IX (assigned_state, assigned_district)` |
| `welfare_sessions` | Active/revoked JWT `jti` sessions | `PK session_id`, `IX (role, account_ref_id)` |
| `activities` | NGO outreach events & geotags | `IX (ngo_id, status)`, `IX (state, district, event_date)`, `CHECK (participant_count >= 0)` |
| `attendance` | Aggregate or consented adult attendance | `FK activity_id ON DELETE CASCADE`, `CHECK (attendees_recorded >= 1)` |
| `distribution_records` | Sanitary pad distribution batches | `FK activity_id ON DELETE CASCADE`, `CHECK (pads_distributed >= 0)` |
| `evidence` | EXIF-stripped photo metadata | `FK activity_id ON DELETE CASCADE`, `CHECK (file_size > 0)` |
| `verification_logs` | Immutable status transition log | `FK activity_id`, `FK government_id`, `IX (activity_id, verified_at)` |
| `welfare_audit_logs` | Security & operation audit log | `IX (actor_role, actor_id, created_at)` |

## Preventing Join Double-Counting in Reports
Joining `activities` directly to both `attendance` and `distribution_records` produces a Cartesian product when an activity has multiple records in both tables. `backend/app/services/report_service.py` avoids this by pre-aggregating `attendance` (`att_subq`) and `distribution_records` (`dist_subq`) per `activity_id` before joining onto `activities`.
