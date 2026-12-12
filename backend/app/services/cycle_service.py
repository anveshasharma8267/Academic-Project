"""Menstrual cycle validation, overlap prevention, and statistics recalculation."""

from datetime import date, timedelta

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.health_models import MenstrualCycle
from app.schemas.user import CyclePredictionResponse, SuspiciousIntervalItem


PREDICTION_DISCLAIMER = (
    "Estimates are calculated solely from your logged cycle history and must not be used as "
    "a contraceptive method or medical diagnosis."
)


def _effective_end(start: date, end: date | None) -> date:
    return end if end is not None else start


def ensure_no_cycle_overlap(
    db: Session,
    *,
    user_id: int,
    start_date: date,
    end_date: date | None,
    exclude_cycle_id: int | None = None,
) -> None:
    """Prevent overlapping or duplicate-start period records for the same user."""
    query = select(MenstrualCycle).where(MenstrualCycle.user_id == user_id)
    if exclude_cycle_id is not None:
        query = query.where(MenstrualCycle.cycle_id != exclude_cycle_id)

    existing_cycles = list(db.scalars(query))
    new_end = _effective_end(start_date, end_date)

    for existing in existing_cycles:
        if existing.period_start_date == start_date:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"A period record already starts on {start_date.isoformat()}.",
            )
        existing_end = _effective_end(existing.period_start_date, existing.period_end_date)
        if start_date <= existing_end and new_end >= existing.period_start_date:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=(
                    f"Period dates overlap with an existing cycle starting "
                    f"{existing.period_start_date.isoformat()}."
                ),
            )


def recalculate_user_cycles(db: Session, user_id: int) -> list[MenstrualCycle]:
    """Recompute bleeding duration and inter-cycle length across all cycles ordered chronologically."""
    cycles = list(
        db.scalars(
            select(MenstrualCycle)
            .where(MenstrualCycle.user_id == user_id)
            .order_by(MenstrualCycle.period_start_date.asc(), MenstrualCycle.cycle_id.asc())
        )
    )

    previous_start: date | None = None
    for cycle in cycles:
        if cycle.period_end_date is not None:
            cycle.bleeding_duration_days = (cycle.period_end_date - cycle.period_start_date).days + 1
        else:
            cycle.bleeding_duration_days = None

        if previous_start is None:
            cycle.cycle_length_days = None
        else:
            cycle.cycle_length_days = (cycle.period_start_date - previous_start).days

        previous_start = cycle.period_start_date

    db.flush()
    return cycles


def summarize_cycle_metrics(
    cycles_desc: list[MenstrualCycle],
) -> tuple[date | None, float | None, float | None, str, str]:
    """Compute real statistics from stored MySQL cycle records without inventing missing metrics."""
    if not cycles_desc:
        return (
            None,
            None,
            None,
            "insufficient_data",
            "Log at least two menstrual cycles to calculate cycle length and regularity.",
        )

    last_period_date = cycles_desc[0].period_start_date
    lengths = [c.cycle_length_days for c in cycles_desc if c.cycle_length_days is not None]
    durations = [c.bleeding_duration_days for c in cycles_desc if c.bleeding_duration_days is not None]

    avg_length = round(sum(lengths) / len(lengths), 1) if lengths else None
    avg_duration = round(sum(durations) / len(durations), 1) if durations else None

    if len(lengths) < 2:
        if len(lengths) == 1:
            return (
                last_period_date,
                avg_length,
                avg_duration,
                "insufficient_data",
                "Only one inter-period interval recorded; log at least 3 period start dates to assess regularity.",
            )
        return (
            last_period_date,
            avg_length,
            avg_duration,
            "insufficient_data",
            "Only one period start date recorded; log additional cycles to compute cycle length.",
        )

    spread = max(lengths) - min(lengths)
    outside_typical_window = any(length < 21 or length > 35 for length in lengths)
    if outside_typical_window or spread > 9:
        return (
            last_period_date,
            avg_length,
            avg_duration,
            "irregular",
            "Recorded cycle intervals fall outside 21-35 days or vary by more than 9 days.",
        )

    return (
        last_period_date,
        avg_length,
        avg_duration,
        "regular",
        "Recorded cycle intervals fall within 21-35 days with <= 9 days variation.",
    )


def compute_cycle_prediction(
    cycles_desc: list[MenstrualCycle],
    reference_date: date | None = None,
) -> CyclePredictionResponse:
    """Deterministically predict next period date from historical MySQL cycle records."""
    today = reference_date or date.today()
    if not cycles_desc:
        return CyclePredictionResponse(
            last_recorded_period_start=None,
            estimated_next_period_date=None,
            estimated_period_end_date=None,
            estimated_range_start=None,
            estimated_range_end=None,
            average_cycle_length=None,
            average_period_duration=None,
            recorded_cycles_count=0,
            valid_intervals_count=0,
            intervals_used=[],
            days_remaining=None,
            cycle_variability_days=None,
            prediction_status="insufficient_history",
            current_cycle_day=None,
            current_cycle_status="No cycles recorded yet",
            uncertainty_message="Log at least 2 menstrual period start dates to generate a cycle estimate.",
            suspicious_intervals=[],
            disclaimer=PREDICTION_DISCLAIMER,
        )

    # Sort chronologically and guard against duplicate start dates
    cycles_asc_raw = sorted(cycles_desc, key=lambda c: (c.period_start_date, c.cycle_id))
    seen_starts: set[date] = set()
    cycles_asc: list[MenstrualCycle] = []
    for c in cycles_asc_raw:
        if c.period_start_date <= today and c.period_start_date not in seen_starts:
            seen_starts.add(c.period_start_date)
            cycles_asc.append(c)

    if not cycles_asc:
        return compute_cycle_prediction([], reference_date=today)

    latest_cycle = cycles_asc[-1]
    latest_start = latest_cycle.period_start_date
    current_cycle_day = (today - latest_start).days + 1

    durations = [
        c.bleeding_duration_days
        for c in cycles_asc
        if c.bleeding_duration_days is not None and 1 <= c.bleeding_duration_days <= 45
    ]
    avg_duration = round(sum(durations) / len(durations), 1) if durations else None

    if len(cycles_asc) == 1:
        return CyclePredictionResponse(
            last_recorded_period_start=latest_start,
            estimated_next_period_date=None,
            estimated_period_end_date=None,
            estimated_range_start=None,
            estimated_range_end=None,
            average_cycle_length=None,
            average_period_duration=avg_duration,
            recorded_cycles_count=1,
            valid_intervals_count=0,
            intervals_used=[],
            days_remaining=None,
            cycle_variability_days=None,
            prediction_status="insufficient_history",
            current_cycle_day=current_cycle_day,
            current_cycle_status=f"Cycle Day {current_cycle_day} · 1 period logged",
            uncertainty_message=(
                "Only 1 period start date is recorded. Log at least 1 more cycle to compute your "
                "cycle interval and next period estimate."
            ),
            suspicious_intervals=[],
            disclaimer=PREDICTION_DISCLAIMER,
        )

    # Calculate consecutive intervals and flag unusual ones without silently discarding
    all_intervals: list[int] = []
    suspicious: list[SuspiciousIntervalItem] = []
    for idx in range(1, len(cycles_asc)):
        prev_start = cycles_asc[idx - 1].period_start_date
        curr_start = cycles_asc[idx].period_start_date
        gap = (curr_start - prev_start).days
        if gap > 0:
            all_intervals.append(gap)
            if gap < 21 or gap > 45:
                suspicious.append(
                    SuspiciousIntervalItem(
                        start_date=prev_start,
                        next_start_date=curr_start,
                        interval_days=gap,
                        note=(
                            "Unusually short interval (< 21 days); review or edit if two entries belong to the same period."
                            if gap < 21
                            else "Extended interval (> 45 days); may reflect a missed cycle, unlogged period, or irregularity."
                        ),
                    )
                )

    # Prefer the latest 3 to 6 intervals (up to 6 most recent positive intervals)
    recent_intervals = all_intervals[-6:]
    avg_cycle = round(sum(recent_intervals) / len(recent_intervals), 1)
    rounded_avg = int(round(avg_cycle))
    estimated_start = latest_start + timedelta(days=rounded_avg)

    est_bleed_days = max(1, int(round(avg_duration))) if avg_duration is not None else 5
    estimated_end = estimated_start + timedelta(days=est_bleed_days - 1)

    variability = (max(recent_intervals) - min(recent_intervals)) if len(recent_intervals) >= 2 else None
    if variability is None:
        margin = 3
    elif variability == 0:
        margin = 1
    else:
        margin = max(2, min(10, (variability + 1) // 2))

    range_start = estimated_start - timedelta(days=margin)
    range_end = estimated_start + timedelta(days=margin)
    days_remaining = (estimated_start - today).days

    is_irregular = (
        any(x < 21 or x > 35 for x in recent_intervals)
        or (variability is not None and variability > 9)
    )

    if days_remaining < 0:
        status_val = "overdue"
        overdue_by = abs(days_remaining)
        cycle_status = f"Cycle Day {current_cycle_day} · Overdue by {overdue_by} day(s)"
        uncertainty = (
            f"Estimated period date passed {overdue_by} day(s) ago. If your period started, log it to "
            "update predictions; if delayed, continue tracking and consult a clinician if concerned."
        )
    elif len(recent_intervals) == 1:
        status_val = "limited_history"
        cycle_status = (
            f"Cycle Day {current_cycle_day} · Due today"
            if days_remaining == 0
            else f"Cycle Day {current_cycle_day} · ~{days_remaining} day(s) remaining"
        )
        uncertainty = (
            "Limited history (1 cycle interval). Estimate accuracy improves once 3+ cycles are logged."
        )
    elif is_irregular:
        status_val = "irregular"
        cycle_status = (
            f"Cycle Day {current_cycle_day} · Due today (variable)"
            if days_remaining == 0
            else f"Cycle Day {current_cycle_day} · ~{days_remaining} day(s) remaining"
        )
        uncertainty = (
            f"Cycle intervals vary ({min(recent_intervals)}–{max(recent_intervals)} days). "
            f"Use the wider window ({range_start.isoformat()} to {range_end.isoformat()})."
        )
    else:
        status_val = "regular"
        cycle_status = (
            f"Cycle Day {current_cycle_day} · Expected today"
            if days_remaining == 0
            else f"Cycle Day {current_cycle_day} · {days_remaining} day(s) remaining"
        )
        uncertainty = (
            f"Estimated window ({range_start.isoformat()} to {range_end.isoformat()}) based on your "
            f"latest {len(recent_intervals)} cycle intervals."
        )

    if suspicious:
        uncertainty = f"{uncertainty} {len(suspicious)} unusual interval(s) detected for review."

    return CyclePredictionResponse(
        last_recorded_period_start=latest_start,
        estimated_next_period_date=estimated_start,
        estimated_period_end_date=estimated_end,
        estimated_range_start=range_start,
        estimated_range_end=range_end,
        average_cycle_length=avg_cycle,
        average_period_duration=avg_duration,
        recorded_cycles_count=len(cycles_asc),
        valid_intervals_count=len(recent_intervals),
        intervals_used=recent_intervals,
        days_remaining=days_remaining,
        cycle_variability_days=variability,
        prediction_status=status_val,  # type: ignore[arg-type]
        current_cycle_day=current_cycle_day,
        current_cycle_status=cycle_status,
        uncertainty_message=uncertainty,
        suspicious_intervals=suspicious,
        disclaimer=PREDICTION_DISCLAIMER,
    )
