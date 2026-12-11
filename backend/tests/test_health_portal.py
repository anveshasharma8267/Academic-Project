"""User Health Portal CRUD, BMI calculation, cycle recalculation, and safeguarding tests."""

from datetime import date, timedelta


def _register_and_headers(client, email: str, name: str = "User Test") -> dict[str, str]:
    client.post(
        "/api/auth/register",
        json={
            "full_name": name,
            "email": email,
            "password": "Password123",
            "confirm_password": "Password123",
            "accept_privacy_notice": True,
        },
    )
    return {"X-CSRF-Token": client.cookies.get("femsense_csrf_token", "")}


def test_profile_bmi_and_adolescent_safeguard(client):
    headers = _register_and_headers(client, "bmi@example.com")

    # Real under-18 rejected without synthetic demo toggle
    minor_block = client.put(
        "/api/user/profile",
        headers=headers,
        json={
            "full_name": "Young User",
            "age": 15,
            "height_cm": 155,
            "weight_kg": 48,
            "is_synthetic_adolescent_case": False,
        },
    )
    assert minor_block.status_code == 403

    # Synthetic adolescent case allowed with age-appropriate non-adult BMI guidance
    synth_ok = client.put(
        "/api/user/profile",
        headers=headers,
        json={
            "full_name": "Synthetic Teen Case",
            "age": 15,
            "height_cm": 155,
            "weight_kg": 48,
            "is_synthetic_adolescent_case": True,
        },
    )
    assert synth_ok.status_code == 200
    assert "growth percentiles" in synth_ok.json()["bmi_guidance"]

    # Adult profile BMI = 64 / (1.6 * 1.6) = 25.00
    adult_ok = client.put(
        "/api/user/profile",
        headers=headers,
        json={
            "full_name": "Adult Case",
            "age": 25,
            "height_cm": 160,
            "weight_kg": 64,
            "is_synthetic_adolescent_case": False,
        },
    )
    assert adult_ok.status_code == 200
    assert adult_ok.json()["bmi"] == 25.0


def test_cycle_recalculation_overlap_and_cross_user_isolation(client):
    headers_a = _register_and_headers(client, "usera@example.com", "User A")
    today = date.today()

    c1 = client.post(
        "/api/user/cycles",
        headers=headers_a,
        json={
            "period_start_date": (today - timedelta(days=60)).isoformat(),
            "period_end_date": (today - timedelta(days=56)).isoformat(),
            "flow_intensity": "Moderate",
            "pain_severity": 4,
        },
    )
    assert c1.status_code == 201
    c1_id = c1.json()["cycle_id"]
    assert c1.json()["bleeding_duration_days"] == 5

    # Overlap must fail 409
    overlap = client.post(
        "/api/user/cycles",
        headers=headers_a,
        json={
            "period_start_date": (today - timedelta(days=58)).isoformat(),
            "period_end_date": (today - timedelta(days=54)).isoformat(),
            "flow_intensity": "Heavy",
            "pain_severity": 6,
        },
    )
    assert overlap.status_code == 409

    c2 = client.post(
        "/api/user/cycles",
        headers=headers_a,
        json={
            "period_start_date": (today - timedelta(days=30)).isoformat(),
            "period_end_date": (today - timedelta(days=26)).isoformat(),
            "flow_intensity": "Moderate",
            "pain_severity": 3,
        },
    )
    assert c2.status_code == 201
    assert c2.json()["cycle_length_days"] == 30

    c3 = client.post(
        "/api/user/cycles",
        headers=headers_a,
        json={
            "period_start_date": (today - timedelta(days=2)).isoformat(),
            "flow_intensity": "Light",
            "pain_severity": 2,
        },
    )
    assert c3.status_code == 201
    assert c3.json()["cycle_length_days"] == 28

    # Deleting middle cycle (c2) recalculates c3 cycle_length_days from 28 to 58
    del_c2 = client.delete(f"/api/user/cycles/{c2.json()['cycle_id']}", headers=headers_a)
    assert del_c2.status_code == 200
    remaining = client.get("/api/user/cycles").json()
    assert remaining[0]["cycle_length_days"] == 58

    # Register User B and confirm User B cannot delete User A's cycle c1
    client.post("/api/auth/logout", headers=headers_a)
    headers_b = _register_and_headers(client, "userb@example.com", "User B")
    forbidden = client.delete(f"/api/user/cycles/{c1_id}", headers=headers_b)
    assert forbidden.status_code == 404

    # Account deletion removes User B cleanly
    del_acc = client.request(
        "DELETE",
        "/api/user/account",
        headers=headers_b,
        json={"confirm_email": "userb@example.com", "password": "Password123"},
    )
    assert del_acc.status_code == 200
