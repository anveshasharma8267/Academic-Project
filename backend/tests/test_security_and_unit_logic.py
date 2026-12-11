"""Pure unit tests for security utilities, BMI, CSV injection defense, EXIF stripping, and schemas."""

from datetime import date
from decimal import Decimal
from io import BytesIO
import os
from pathlib import Path
import sys
from types import SimpleNamespace

from fastapi import UploadFile
from PIL import Image
import pytest

BACKEND_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_ROOT))

os.environ.setdefault("JWT_SECRET_KEY", "test_only_ephemeral_jwt_secret_key_at_least_32_bytes_long")

from app.schemas.auth import RegisterRequest
from app.schemas.ngo import ActivityCreate, AttendanceCreate
from app.schemas.user import CycleCreate, HealthProfileUpsert
from app.services.cycle_service import summarize_cycle_metrics
from app.services.report_service import generate_safe_csv
from app.services.storage_service import LocalStorageAdapter, process_and_store_evidence_image
from app.utils.security import create_access_token, decode_access_token, hash_password, verify_password
from app.utils.validators import compute_bmi, sanitize_csv_cell, validate_password_strength


def test_argon2_hashing_and_jwt_roundtrip():
    hashed = hash_password("StrongPass123")
    assert hashed != "StrongPass123"
    assert verify_password("StrongPass123", hashed) is True
    assert verify_password("WrongPass123", hashed) is False

    with pytest.raises(ValueError):
        validate_password_strength("weak")

    token, jti, _ = create_access_token(subject_id=42, role="USER", expires_minutes=15)
    claims = decode_access_token(token)
    assert claims["sub"] == "42"
    assert claims["role"] == "USER"
    assert claims["jti"] == jti


def test_bmi_and_csv_sanitization():
    assert compute_bmi(Decimal("160"), Decimal("64")) == Decimal("25.00")
    assert sanitize_csv_cell("=SUM(A1:A2)") == "'=SUM(A1:A2)"
    assert sanitize_csv_cell("+cmd|' /C calc'!A0") == "'+cmd|' /C calc'!A0"
    assert sanitize_csv_cell("@HYPERLINK()") == "'@HYPERLINK()"
    assert sanitize_csv_cell("Safe Text") == "Safe Text"

    csv_text = generate_safe_csv(
        [
            SimpleNamespace(
                ngo_name="=EVIL()",
                event_title="+Formula",
                activity_type="Menstrual awareness session",
                event_date=date(2026, 11, 1),
                state="Maharashtra",
                district="Pune",
                city_or_village="Kothrud",
                venue="Hall",
                participant_count=30,
                pads_distributed_total=90,
                status="APPROVED",
            )
        ]
    )
    assert "'=EVIL()" in csv_text
    assert "'+Formula" in csv_text


def test_pydantic_security_and_minor_attendance_guards():
    # Reject role escalation in RegisterRequest
    with pytest.raises(Exception):
        RegisterRequest(
            full_name="Test User",
            email="test@example.com",
            password="Password123",
            confirm_password="Password123",
            accept_privacy_notice=True,
            role="GOVERNMENT",  # type: ignore[call-arg]
        )

    # Minor group with participant name must be blocked
    with pytest.raises(ValueError):
        AttendanceCreate(
            attendees_recorded=1,
            is_minor_group=True,
            consent_status="consented",
            participant_name="Minor Student",
            attendance_date=date.today(),
        )

    # Invalid menarche age > current age must fail
    with pytest.raises(ValueError):
        HealthProfileUpsert(
            age=13,
            height_cm=Decimal("150"),
            weight_kg=Decimal("45"),
            age_at_first_menstruation=15,
        )

    # Cycle end before start must fail
    with pytest.raises(ValueError):
        CycleCreate(
            period_start_date=date(2026, 11, 10),
            period_end_date=date(2026, 11, 5),
            flow_intensity="Moderate",
            pain_severity=4,
        )

    # Mismatched single coordinate rejected
    with pytest.raises(ValueError):
        ActivityCreate(
            event_title="Camp One",
            activity_type="Menstrual awareness session",
            description="Outreach camp description here.",
            event_date=date(2026, 11, 1),
            event_time="10:00",
            state="Maharashtra",
            district="Pune",
            city_or_village="Pune",
            venue="Hall",
            latitude=Decimal("18.5"),
        )


def test_cycle_metrics_never_invent_insufficient_history():
    last_d, avg_len, avg_bleed, reg, _ = summarize_cycle_metrics([])
    assert last_d is None
    assert avg_len is None
    assert avg_bleed is None
    assert reg == "insufficient_data"


@pytest.mark.anyio
async def test_image_exif_stripping_on_upload(tmp_path):
    # Create JPEG containing fake EXIF Make tag
    buf = BytesIO()
    img = Image.new("RGB", (64, 64), color=(112, 70, 168))
    exif = img.getexif()
    exif[271] = "SensitiveDeviceManufacturer"
    img.save(buf, format="JPEG", exif=exif)
    buf.seek(0)

    upload = UploadFile(filename="field_photo.jpg", file=buf)
    adapter = LocalStorageAdapter(base_dir=tmp_path)
    _, key, mime, size = await process_and_store_evidence_image(
        upload, ngo_id=1, activity_id=2, storage=adapter
    )
    assert mime == "image/jpeg"
    assert size > 0

    stored_bytes = adapter.read_bytes(key)
    with Image.open(BytesIO(stored_bytes)) as clean_img:
        assert len(clean_img.getexif()) == 0
