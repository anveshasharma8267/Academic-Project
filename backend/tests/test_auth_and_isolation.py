"""Authentication, RBAC, CSRF, session revocation, and privacy isolation tests."""

from datetime import datetime, timedelta, timezone

from app.models.welfare_models import GovernmentAccount, NgoAccount, NgoProfile
from app.utils.security import create_access_token, hash_password


def _csrf_headers(client) -> dict[str, str]:
    token = client.cookies.get("femsense_csrf_token", "")
    return {"X-CSRF-Token": token}


def test_public_registration_and_privilege_escalation_prevention(client):
    # Attempt to pass elevated role must fail validation (extra="forbid")
    resp = client.post(
        "/api/auth/register",
        json={
            "full_name": "Attacker",
            "email": "attacker@example.com",
            "password": "Password123",
            "confirm_password": "Password123",
            "accept_privacy_notice": True,
            "role": "GOVERNMENT",
        },
    )
    assert resp.status_code == 422

    # Valid ordinary USER registration
    ok = client.post(
        "/api/auth/register",
        json={
            "full_name": "Priya Nair",
            "email": "priya@example.com",
            "password": "Password123",
            "confirm_password": "Password123",
            "accept_privacy_notice": True,
        },
    )
    assert ok.status_code == 201
    body = ok.json()
    assert body["user"]["role"] == "USER"
    assert body["redirect_path"] == "/user"
    assert "femsense_access_token" in client.cookies

    # Duplicate email returns 409
    dup = client.post(
        "/api/auth/register",
        json={
            "full_name": "Priya Two",
            "email": "priya@example.com",
            "password": "Password123",
            "confirm_password": "Password123",
            "accept_privacy_notice": True,
        },
    )
    assert dup.status_code == 409


def test_csrf_logout_revocation_and_expired_jwt(client):
    client.post(
        "/api/auth/register",
        json={
            "full_name": "Kavya Rao",
            "email": "kavya@example.com",
            "password": "Password123",
            "confirm_password": "Password123",
            "accept_privacy_notice": True,
        },
    )

    # Cookie mutation without CSRF header must fail 403
    no_csrf = client.post("/api/auth/logout")
    assert no_csrf.status_code == 403

    # Valid CSRF logout revokes session
    ok_logout = client.post("/api/auth/logout", headers=_csrf_headers(client))
    assert ok_logout.status_code == 200

    # Subsequent /me must be unauthorized
    me = client.get("/api/auth/me")
    assert me.status_code == 401

    # Expired JWT check
    expired_token, _, _ = create_access_token(subject_id=999, role="USER", expires_minutes=-5)
    exp_resp = client.get("/api/auth/me", headers={"Authorization": f"Bearer {expired_token}"})
    assert exp_resp.status_code == 401


def test_cross_portal_privacy_isolation(client, db_sessions):
    _, welfare_db = db_sessions

    ngo = NgoProfile(
        ngo_name="Test Welfare NGO",
        registration_number="REG-TEST-01",
        email="ngo@example.org",
        phone="9999999999",
        state="Maharashtra",
        district="Pune",
        address="Pune",
        verification_status="VERIFIED",
    )
    welfare_db.add(ngo)
    welfare_db.flush()

    ngo_acc = NgoAccount(
        ngo_id=ngo.ngo_id,
        full_name="NGO Worker",
        email="worker@ngo.org",
        password_hash=hash_password("NgoPass123"),
        is_active=True,
    )
    gov_acc = GovernmentAccount(
        full_name="Gov Officer",
        email="officer@gov.in",
        password_hash=hash_password("GovPass123"),
        department="Health",
        designation="Officer",
        assigned_state="Maharashtra",
        assigned_district="Pune",
        is_active=True,
    )
    welfare_db.add_all([ngo_acc, gov_acc])
    welfare_db.commit()

    # NGO cannot access User Health Portal or Government Portal
    ngo_login = client.post("/api/auth/login", json={"email": "worker@ngo.org", "password": "NgoPass123"})
    assert ngo_login.status_code == 200
    assert client.get("/api/user/dashboard").status_code == 403
    assert client.get("/api/user/assessments").status_code == 403
    assert client.get("/api/gov/dashboard").status_code == 403
    client.post("/api/auth/logout", headers=_csrf_headers(client))

    # Government official cannot access User Health Portal or NGO Field Portal
    gov_login = client.post("/api/auth/login", json={"email": "officer@gov.in", "password": "GovPass123"})
    assert gov_login.status_code == 200
    assert client.get("/api/user/dashboard").status_code == 403
    assert client.get("/api/user/cycles").status_code == 403
    assert client.get("/api/ngo/dashboard").status_code == 403
