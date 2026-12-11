"""MySQL database constraints, SQL injection safety, and schema engine verification."""

from datetime import date, time
import pytest
from sqlalchemy import inspect, text
from sqlalchemy.exc import IntegrityError

from app.models.health_models import HealthProfile, MenstrualCycle, User
from app.models.welfare_models import Activity, NgoAccount, NgoProfile


def test_mysql_tables_innodb_and_utf8mb4(mysql_test_engines):
    h_engine, w_engine = mysql_test_engines
    h_tables = set(inspect(h_engine).get_table_names())
    w_tables = set(inspect(w_engine).get_table_names())

    assert {"users", "health_profiles", "menstrual_cycles", "symptom_logs", "health_assessments", "consent_records"}.issubset(h_tables)
    assert {"ngo_profiles", "ngo_accounts", "government_accounts", "activities", "attendance", "distribution_records", "evidence", "verification_logs"}.issubset(w_tables)

    with h_engine.connect() as conn:
        row = conn.execute(
            text("SELECT ENGINE, TABLE_COLLATION FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users'")
        ).one()
        assert row[0] == "InnoDB"
        assert "utf8mb4" in row[1]


def test_foreign_keys_unique_and_check_constraints(db_sessions):
    health_db, welfare_db = db_sessions

    u1 = User(full_name="Test One", email="dup@example.com", password_hash="hash")
    health_db.add(u1)
    health_db.flush()

    # Duplicate unique email must raise IntegrityError
    u2 = User(full_name="Test Two", email="dup@example.com", password_hash="hash")
    health_db.add(u2)
    with pytest.raises(IntegrityError):
        health_db.flush()
    health_db.rollback()

    # Invalid pain_severity > 10 violates CHECK constraint
    u3 = User(full_name="Test Three", email="valid@example.com", password_hash="hash")
    health_db.add(u3)
    health_db.flush()
    bad_cycle = MenstrualCycle(
        user_id=u3.user_id,
        period_start_date=date(2026, 10, 1),
        period_end_date=date(2026, 10, 5),
        flow_intensity="Moderate",
        pain_severity=15,
    )
    health_db.add(bad_cycle)
    with pytest.raises(Exception):
        health_db.flush()
    health_db.rollback()

    # Foreign key enforcement in welfare DB
    bad_activity = Activity(
        ngo_id=99999,
        created_by=99999,
        event_title="Orphan Event",
        activity_type="Menstrual awareness session",
        description="Should fail FK",
        event_date=date(2026, 10, 1),
        event_time=time(10, 0),
        state="Maharashtra",
        district="Pune",
        city_or_village="Pune",
        venue="Hall",
    )
    welfare_db.add(bad_activity)
    with pytest.raises(IntegrityError):
        welfare_db.flush()
    welfare_db.rollback()


def test_sql_injection_payload_safety(client):
    # Attempt SQL injection string in email login
    resp = client.post(
        "/api/auth/login",
        json={"email": "admin@example.com' OR '1'='1", "password": "Password123"},
    )
    assert resp.status_code in (401, 422)
