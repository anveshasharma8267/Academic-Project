"""Tests for deterministic next-period prediction and context-aware FemSense Assistant chatbot."""

from datetime import date, timedelta
from types import SimpleNamespace

from app.config import get_settings
from app.services.cycle_service import compute_cycle_prediction


def _fake_cycle(start: date, end: date | None = None, cid: int = 1):
    bleed = ((end - start).days + 1) if end else None
    return SimpleNamespace(
        cycle_id=cid,
        period_start_date=start,
        period_end_date=end,
        bleeding_duration_days=bleed,
        flow_intensity="Moderate",
        pain_severity=3,
    )


def test_prediction_exact_prompt_example_and_leap_years():
    # Example: Oct 28, Nov 25, Dec 23 -> intervals [28, 28], avg 28.0 -> Jan 20
    cycles = [
        _fake_cycle(date(2025, 12, 23), date(2025, 12, 27), 3),
        _fake_cycle(date(2025, 11, 25), date(2025, 11, 29), 2),
        _fake_cycle(date(2025, 10, 28), date(2025, 11, 1), 1),
    ]
    pred = compute_cycle_prediction(cycles, reference_date=date(2026, 1, 5))
    assert pred.average_cycle_length == 28.0
    assert pred.average_period_duration == 5.0
    assert pred.intervals_used == [28, 28]
    assert pred.estimated_next_period_date == date(2026, 1, 20)
    assert pred.days_remaining == 15
    assert pred.prediction_status == "regular"

    # Leap year check: 2024-02-01 + 28 days = 2024-02-29
    leap_cycles = [
        _fake_cycle(date(2024, 2, 1), None, 2),
        _fake_cycle(date(2024, 1, 4), None, 1),
    ]
    leap_pred = compute_cycle_prediction(leap_cycles, reference_date=date(2024, 2, 10))
    assert leap_pred.estimated_next_period_date == date(2024, 2, 29)
    assert leap_pred.average_period_duration is None


def test_prediction_edge_cases_insufficient_irregular_overdue_and_suspicious():
    assert compute_cycle_prediction([]).prediction_status == "insufficient_history"
    one = compute_cycle_prediction([_fake_cycle(date(2026, 11, 1), cid=1)], reference_date=date(2026, 11, 10))
    assert one.prediction_status == "insufficient_history"
    assert one.estimated_next_period_date is None

    # Irregular & suspicious interval (< 21 or > 45) flagged, not silently discarded
    irreg = [
        _fake_cycle(date(2026, 11, 20), cid=4),
        _fake_cycle(date(2026, 10, 1), cid=3),   # 50 days -> flagged
        _fake_cycle(date(2026, 9, 13), cid=2),   # 18 days -> flagged
        _fake_cycle(date(2026, 8, 16), cid=1),   # 28 days
    ]
    irreg_pred = compute_cycle_prediction(irreg, reference_date=date(2026, 11, 25))
    assert irreg_pred.prediction_status == "irregular"
    assert len(irreg_pred.suspicious_intervals) == 2
    assert irreg_pred.cycle_variability_days == 32

    # Overdue case
    overdue_pred = compute_cycle_prediction(
        [_fake_cycle(date(2026, 10, 10), cid=2), _fake_cycle(date(2026, 9, 12), cid=1)],
        reference_date=date(2026, 11, 15),
    )
    assert overdue_pred.prediction_status == "overdue"
    assert overdue_pred.days_remaining is not None and overdue_pred.days_remaining < 0


def test_prediction_api_recalculation_and_chatbot_integration(client):
    client.post(
        "/api/auth/register",
        json={
            "full_name": "Meera Chat",
            "email": "meera.chat@example.org",
            "password": "Password123",
            "confirm_password": "Password123",
            "accept_privacy_notice": True,
        },
    )
    headers = {"X-CSRF-Token": client.cookies.get("femsense_csrf_token", "")}

    today = date.today()
    # Log 3 regular 28-day cycles
    for idx, days_ago in enumerate([66, 38, 10], start=1):
        start_d = today - timedelta(days=days_ago)
        end_d = start_d + timedelta(days=4)
        res = client.post(
            "/api/user/cycles",
            headers=headers,
            json={
                "period_start_date": start_d.isoformat(),
                "period_end_date": end_d.isoformat(),
                "flow_intensity": "Moderate",
                "pain_severity": 3,
            },
        )
        assert res.status_code == 201

    pred_resp = client.get("/api/user/cycle-prediction")
    assert pred_resp.status_code == 200
    pred = pred_resp.json()
    assert pred["average_cycle_length"] == 28.0
    assert pred["estimated_next_period_date"] == (today + timedelta(days=18)).isoformat()
    assert pred["days_remaining"] == 18

    # Chatbot without AI consent must return 403
    no_consent = client.post(
        "/api/user/chat",
        headers=headers,
        json={"message": "When is my next period expected?"},
    )
    assert no_consent.status_code == 403

    # Grant AI consent
    consent_ok = client.post(
        "/api/user/consent",
        headers=headers,
        json={"consent_type": "ai_external_processing", "granted": True},
    )
    assert consent_ok.status_code == 200

    # If Gemini key is configured, verify live multi-turn chatbot + RAG + deterministic prediction grounding
    if get_settings().GEMINI_API_KEY.strip():
        chat1 = client.post(
            "/api/user/chat",
            headers=headers,
            json={"message": "When is my next period expected?", "history": []},
        )
        assert chat1.status_code == 200
        body1 = chat1.json()
        assert body1["used_cycle_prediction"] is True
        assert body1["reply"]

        chat2 = client.post(
            "/api/user/chat",
            headers=headers,
            json={
                "message": "What are common symptoms of PCOS, and I also felt fainting with heavy bleeding today?",
                "history": [
                    {"role": "user", "content": "When is my next period expected?"},
                    {"role": "assistant", "content": body1["reply"]},
                ],
            },
        )
        assert chat2.status_code == 200
        body2 = chat2.json()
        assert len(body2["sources"]) >= 1
        assert len(body2["warning_signs"]) >= 1
