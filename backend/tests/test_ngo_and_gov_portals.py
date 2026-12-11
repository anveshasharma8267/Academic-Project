"""NGO Field Portal & Government Monitoring Portal integration and privacy tests."""

from datetime import date, timedelta
from io import BytesIO
from PIL import Image

from app.models.welfare_models import GovernmentAccount, NgoAccount, NgoProfile
from app.utils.security import hash_password


def _make_png_bytes() -> bytes:
    buf = BytesIO()
    img = Image.new("RGB", (32, 32), color=(112, 70, 168))
    img.save(buf, format="PNG")
    return buf.getvalue()


def test_ngo_workflow_and_gov_verification_reports_and_csv(client, db_sessions):
    _, welfare_db = db_sessions

    ngo1 = NgoProfile(
        ngo_name="Sakhi Pune",
        registration_number="REG-001",
        email="sakhi@example.org",
        phone="9000000001",
        state="Maharashtra",
        district="Pune",
        address="Pune",
        verification_status="VERIFIED",
    )
    ngo2 = NgoProfile(
        ngo_name="Other Nagpur",
        registration_number="REG-002",
        email="other@example.org",
        phone="9000000002",
        state="Maharashtra",
        district="Nagpur",
        address="Nagpur",
        verification_status="VERIFIED",
    )
    welfare_db.add_all([ngo1, ngo2])
    welfare_db.flush()

    welfare_db.add(
        NgoAccount(
            ngo_id=ngo1.ngo_id,
            full_name="Worker 1",
            email="w1@ngo.org",
            password_hash=hash_password("NgoPass123"),
        )
    )
    welfare_db.add(
        NgoAccount(
            ngo_id=ngo2.ngo_id,
            full_name="Worker 2",
            email="w2@ngo.org",
            password_hash=hash_password("NgoPass123"),
        )
    )
    welfare_db.add(
        GovernmentAccount(
            full_name="Pune District Officer",
            email="pune.gov@gov.in",
            password_hash=hash_password("GovPass123"),
            department="Health",
            designation="Nodal Officer",
            assigned_state="Maharashtra",
            assigned_district="Pune",
        )
    )
    welfare_db.commit()

    # Login NGO 1
    client.post("/api/auth/login", json={"email": "w1@ngo.org", "password": "NgoPass123"})
    headers_ngo1 = {"X-CSRF-Token": client.cookies.get("femsense_csrf_token", "")}

    # Create activity with formula-injection payload in title to test CSV sanitization later
    ev_date = (date.today() - timedelta(days=2)).isoformat()
    create = client.post(
        "/api/ngo/events",
        headers=headers_ngo1,
        json={
            "event_title": "=CMD|' /C calc'!A0 Awareness Camp",
            "activity_type": "Menstrual awareness session",
            "description": "Community education and menstrual hygiene outreach camp.",
            "event_date": ev_date,
            "event_time": "10:00:00",
            "state": "Maharashtra",
            "district": "Pune",
            "city_or_village": "Kothrud",
            "venue": "Community Hall",
            "participant_count": 40,
            "pads_distributed_planned": 120,
        },
    )
    assert create.status_code == 201
    act_id = create.json()["activity_id"]

    # Minor group PII must be blocked
    minor_pii = client.post(
        f"/api/ngo/events/{act_id}/attendance",
        headers=headers_ngo1,
        json={
            "attendees_recorded": 1,
            "is_minor_group": True,
            "consent_status": "consented",
            "participant_name": "Minor Name",
            "attendance_date": ev_date,
        },
    )
    assert minor_pii.status_code == 422

    # Valid attendance + distribution + evidence
    att1 = client.post(
        f"/api/ngo/events/{act_id}/attendance",
        headers=headers_ngo1,
        json={
            "attendees_recorded": 45,
            "is_unique_beneficiary": True,
            "is_minor_group": False,
            "consent_status": "anonymous_aggregate",
            "attendance_date": ev_date,
        },
    )
    assert att1.status_code == 201

    dist1 = client.post(
        f"/api/ngo/events/{act_id}/distribution",
        headers=headers_ngo1,
        json={
            "pads_distributed": 135,
            "participant_count": 45,
            "distribution_date": ev_date,
        },
    )
    assert dist1.status_code == 201

    # Duplicate distribution blocked
    dist_dup = client.post(
        f"/api/ngo/events/{act_id}/distribution",
        headers=headers_ngo1,
        json={
            "pads_distributed": 135,
            "participant_count": 45,
            "distribution_date": ev_date,
        },
    )
    assert dist_dup.status_code == 409

    # Upload real PNG image
    up = client.post(
        f"/api/ngo/events/{act_id}/evidence",
        headers=headers_ngo1,
        files={"file": ("camp.png", _make_png_bytes(), "image/png")},
    )
    assert up.status_code == 201

    # Submit without coordinates fails
    fail_sub = client.post(f"/api/ngo/events/{act_id}/submit", headers=headers_ngo1)
    assert fail_sub.status_code == 400

    # Add coordinates and submit
    client.put(
        f"/api/ngo/events/{act_id}",
        headers=headers_ngo1,
        json={
            "event_title": "=CMD|' /C calc'!A0 Awareness Camp",
            "activity_type": "Menstrual awareness session",
            "description": "Community education and menstrual hygiene outreach camp.",
            "event_date": ev_date,
            "event_time": "10:00:00",
            "state": "Maharashtra",
            "district": "Pune",
            "city_or_village": "Kothrud",
            "venue": "Community Hall",
            "latitude": 18.5074,
            "longitude": 73.8077,
            "location_source": "device_gps",
            "gps_accuracy": 15.0,
            "participant_count": 45,
            "pads_distributed_planned": 135,
        },
    )
    ok_sub = client.post(f"/api/ngo/events/{act_id}/submit", headers=headers_ngo1)
    assert ok_sub.status_code == 200
    assert ok_sub.json()["status"] == "PENDING"

    # NGO 2 cannot access NGO 1's activity
    client.post("/api/auth/logout", headers=headers_ngo1)
    client.post("/api/auth/login", json={"email": "w2@ngo.org", "password": "NgoPass123"})
    headers_ngo2 = {"X-CSRF-Token": client.cookies.get("femsense_csrf_token", "")}
    assert client.get(f"/api/ngo/events/{act_id}").status_code == 404

    # Create a Nagpur activity for jurisdiction check
    nagpur_ev = client.post(
        "/api/ngo/events",
        headers=headers_ngo2,
        json={
            "event_title": "Nagpur Outreach",
            "activity_type": "Community outreach programme",
            "description": "Nagpur community session outside Pune district.",
            "event_date": ev_date,
            "event_time": "11:00:00",
            "state": "Maharashtra",
            "district": "Nagpur",
            "city_or_village": "Sitabuldi",
            "venue": "Town Hall",
            "latitude": 21.1458,
            "longitude": 79.0882,
            "location_source": "manual_entry",
            "participant_count": 20,
            "pads_distributed_planned": 50,
        },
    ).json()
    client.post(f"/api/ngo/events/{nagpur_ev['activity_id']}/submit", headers=headers_ngo2)
    client.post("/api/auth/logout", headers=headers_ngo2)

    # Government officer login (Pune district jurisdiction)
    client.post("/api/auth/login", json={"email": "pune.gov@gov.in", "password": "GovPass123"})
    headers_gov = {"X-CSRF-Token": client.cookies.get("femsense_csrf_token", "")}

    # Out-of-jurisdiction Nagpur activity denied
    assert client.get(f"/api/gov/events/{nagpur_ev['activity_id']}").status_code == 403

    # Approve Pune activity inside transaction
    approve = client.patch(
        f"/api/gov/events/{act_id}/status",
        headers=headers_gov,
        json={"status": "APPROVED", "remarks": "Verified geotag and evidence."},
    )
    assert approve.status_code == 200
    assert approve.json()["status"] == "APPROVED"

    # Reports verify no double counting (participants=45, pads=135)
    reports = client.get("/api/gov/reports").json()
    assert reports["total_participants"] == 45
    assert reports["total_pads_distributed"] == 135

    # CSV export neutralizes formula injection prefix '=' with leading "'"
    csv_resp = client.get("/api/gov/export")
    assert csv_resp.status_code == 200
    assert "'=CMD" in csv_resp.text
