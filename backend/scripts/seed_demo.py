"""Development-only fictional demo seeder with securely generated credentials.

Never run in production and never creates fake completed AI assessments.
"""

from datetime import date, datetime, time, timedelta
from decimal import Decimal
from pathlib import Path
import secrets
import string
import sys

from sqlalchemy import select

BACKEND_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_ROOT))

from app.config import get_settings
from app.database import HealthSessionLocal, WelfareSessionLocal
from app.models.health_models import ConsentRecord, HealthProfile, MenstrualCycle, SymptomLog, User
from app.models.welfare_models import (
    Activity,
    Attendance,
    DistributionRecord,
    GovernmentAccount,
    NgoAccount,
    NgoProfile,
    VerificationLog,
)
from app.services.cycle_service import recalculate_user_cycles
from app.utils.security import hash_password
from app.utils.validators import compute_bmi


def _generate_dev_password() -> str:
    alphabet = string.ascii_letters + string.digits
    body = "".join(secrets.choice(alphabet) for _ in range(10))
    return f"Fs!{body}9A"


def seed_health_demo() -> tuple[str, str]:
    email = "demo.user@example.org"
    generated_pwd = _generate_dev_password()
    today = date.today()

    with HealthSessionLocal() as db:
        existing = db.scalar(select(User).where(User.email == email))
        if existing is not None:
            print(f"[HEALTH] Demo user '{email}' already exists (skipping duplicate seed).")
            return email, "<unchanged-existing-account>"

        user = User(
            full_name="Aarohi Demo (Synthetic Academic Profile)",
            email=email,
            password_hash=hash_password(generated_pwd),
            is_active=True,
            is_synthetic_demo=True,
        )
        db.add(user)
        db.flush()

        bmi = compute_bmi(Decimal("160.00"), Decimal("62.00"))
        db.add(
            HealthProfile(
                user_id=user.user_id,
                age=24,
                height_cm=Decimal("160.00"),
                weight_kg=Decimal("62.00"),
                bmi=bmi,
                blood_group="O+",
                age_at_first_menstruation=13,
                medical_history="[DEMO DATA] No prior surgeries reported.",
                previously_diagnosed_conditions="None reported",
                hormonal_medication=False,
                pregnancy_possibility="no",
                is_synthetic_adolescent_case=False,
            )
        )

        db.add(
            ConsentRecord(
                user_id=user.user_id,
                consent_type="health_data_storage",
                consent_status="granted",
                consent_version="1.0",
            )
        )
        db.add(
            ConsentRecord(
                user_id=user.user_id,
                consent_type="ai_external_processing",
                consent_status="granted",
                consent_version="1.0",
            )
        )

        # Sample fictional cycles spanning recent months
        sample_cycles = [
            (today - timedelta(days=118), today - timedelta(days=113), "Moderate", 4, "[DEMO] Regular flow"),
            (today - timedelta(days=76), today - timedelta(days=70), "Heavy", 6, "[DEMO] Longer interval"),
            (today - timedelta(days=34), today - timedelta(days=29), "Moderate", 5, "[DEMO] Moderate cramps"),
        ]
        for start_d, end_d, flow, pain, note in sample_cycles:
            db.add(
                MenstrualCycle(
                    user_id=user.user_id,
                    period_start_date=start_d,
                    period_end_date=end_d,
                    flow_intensity=flow,
                    pain_severity=pain,
                    notes=note,
                )
            )
        db.flush()
        recalculate_user_cycles(db, user.user_id)

        sample_symptoms = [
            ("Irregular periods", "present", "moderate", "4 months", today - timedelta(days=7)),
            ("Acne", "present", "mild", "3 months", today - timedelta(days=7)),
            ("Fatigue", "present", "mild", "2 weeks", today - timedelta(days=3)),
            ("Fainting", "absent", "none", None, today - timedelta(days=3)),
        ]
        for name, status_val, sev, dur, rec_d in sample_symptoms:
            db.add(
                SymptomLog(
                    user_id=user.user_id,
                    symptom_name=name,
                    symptom_status=status_val,
                    severity=sev,
                    duration=dur,
                    recorded_date=rec_d,
                    notes="[DEMO DATA] Synthetic academic symptom entry",
                )
            )

        db.commit()
    return email, generated_pwd


def seed_welfare_demo() -> tuple[tuple[str, str], tuple[str, str]]:
    ngo_email = "demo.ngo@example.org"
    gov_email = "demo.gov@example.org"
    ngo_pwd = _generate_dev_password()
    gov_pwd = _generate_dev_password()
    today = date.today()

    with WelfareSessionLocal() as db:
        ngo = db.scalar(select(NgoProfile).where(NgoProfile.registration_number == "DEMO-NGO-MH-2026-001"))
        if ngo is None:
            ngo = NgoProfile(
                ngo_name="Sakhi Menstrual Welfare Trust [DEMO]",
                registration_number="DEMO-NGO-MH-2026-001",
                email="contact.demo.ngo@example.org",
                phone="+91-9000000101",
                state="Maharashtra",
                district="Pune",
                address="14 Civic Welfare Road, Shivajinagar, Pune, Maharashtra",
                verification_status="VERIFIED",
            )
            db.add(ngo)
            db.flush()

        ngo_acc = db.scalar(select(NgoAccount).where(NgoAccount.email == ngo_email))
        if ngo_acc is None:
            ngo_acc = NgoAccount(
                ngo_id=ngo.ngo_id,
                full_name="Meera Deshmukh [DEMO NGO Coordinator]",
                email=ngo_email,
                password_hash=hash_password(ngo_pwd),
                is_active=True,
            )
            db.add(ngo_acc)
            db.flush()
        else:
            ngo_pwd = "<unchanged-existing-account>"

        gov_acc = db.scalar(select(GovernmentAccount).where(GovernmentAccount.email == gov_email))
        if gov_acc is None:
            gov_acc = GovernmentAccount(
                full_name="Dr. Rajesh Kulkarni [DEMO Nodal Officer]",
                email=gov_email,
                password_hash=hash_password(gov_pwd),
                department="State Department of Public Health & Women Welfare",
                designation="District Nodal Monitoring Officer",
                assigned_state="Maharashtra",
                assigned_district="Pune",
                is_active=True,
            )
            db.add(gov_acc)
            db.flush()
        else:
            gov_pwd = "<unchanged-existing-account>"

        existing_act = db.scalar(select(Activity).where(Activity.ngo_id == ngo.ngo_id))
        if existing_act is None:
            approved_act = Activity(
                ngo_id=ngo.ngo_id,
                created_by=ngo_acc.account_id,
                event_title="[DEMO] Pune Community Menstrual Hygiene Workshop",
                activity_type="Hygiene awareness workshop",
                description="[DEMO DATA] Community educational workshop and biodegradable pad distribution drive.",
                event_date=today - timedelta(days=12),
                event_time=time(10, 30),
                state="Maharashtra",
                district="Pune",
                city_or_village="Kothrud",
                venue="Ward 14 Community Hall",
                latitude=Decimal("18.5074000"),
                longitude=Decimal("73.8077000"),
                location_source="manual_entry",
                participant_count=85,
                pads_distributed_planned=250,
                notes="[DEMO DATA] Approved demonstration outreach record.",
                status="APPROVED",
                submitted_at=datetime.now() - timedelta(days=11),
            )
            pending_act = Activity(
                ngo_id=ngo.ngo_id,
                created_by=ngo_acc.account_id,
                event_title="[DEMO] School Menstrual Health & Pad Drive",
                activity_type="School awareness programme",
                description="[DEMO DATA] Awareness session for high school teachers and students (anonymous aggregate attendance only).",
                event_date=today - timedelta(days=3),
                event_time=time(11, 0),
                state="Maharashtra",
                district="Pune",
                city_or_village="Hadapsar",
                venue="Government Secondary School Ground",
                latitude=Decimal("18.5089000"),
                longitude=Decimal("73.9259000"),
                location_source="device_gps",
                gps_accuracy=Decimal("18.50"),
                participant_count=120,
                pads_distributed_planned=360,
                notes="[DEMO DATA] Awaiting government officer verification.",
                status="PENDING",
                submitted_at=datetime.now() - timedelta(days=2),
            )
            db.add_all([approved_act, pending_act])
            db.flush()

            db.add(
                Attendance(
                    activity_id=approved_act.activity_id,
                    attendees_recorded=85,
                    is_unique_beneficiary=True,
                    is_minor_group=False,
                    consent_status="anonymous_aggregate",
                    attendance_date=approved_act.event_date,
                )
            )
            db.add(
                Attendance(
                    activity_id=pending_act.activity_id,
                    attendees_recorded=120,
                    is_unique_beneficiary=True,
                    is_minor_group=True,
                    consent_status="anonymous_aggregate",
                    attendance_date=pending_act.event_date,
                )
            )
            db.add(
                DistributionRecord(
                    activity_id=approved_act.activity_id,
                    pads_distributed=255,
                    participant_count=85,
                    distribution_date=approved_act.event_date,
                    notes="[DEMO DATA] Verified 3 pads per participant.",
                )
            )
            db.add(
                DistributionRecord(
                    activity_id=pending_act.activity_id,
                    pads_distributed=360,
                    participant_count=120,
                    distribution_date=pending_act.event_date,
                    notes="[DEMO DATA] 3 pads distributed per attendee.",
                )
            )
            db.add(
                VerificationLog(
                    activity_id=approved_act.activity_id,
                    government_id=gov_acc.government_id,
                    previous_status="PENDING",
                    updated_status="APPROVED",
                    remarks="[DEMO DATA] Verified coordinates, attendance summary, and distribution records.",
                )
            )

        db.commit()
    return (ngo_email, ngo_pwd), (gov_email, gov_pwd)


def main() -> None:
    settings = get_settings()
    if settings.ENVIRONMENT == "production":
        raise RuntimeError("Demo seeding is strictly prohibited when ENVIRONMENT=production.")

    user_creds = seed_health_demo()
    ngo_creds, gov_creds = seed_welfare_demo()

    print("\n=== FemSense AI Development Demo Accounts (Fictional Data Only) ===")
    print(f"USER Portal      -> Email: {user_creds[0]} | Password: {user_creds[1]}")
    print(f"NGO Portal       -> Email: {ngo_creds[0]} | Password: {ngo_creds[1]}")
    print(f"GOVERNMENT Portal-> Email: {gov_creds[0]} | Password: {gov_creds[1]}")
    print("Note: No fake AI assessments were seeded. Use 'Analyse My Health' with GEMINI_API_KEY configured.\n")


if __name__ == "__main__":
    main()
