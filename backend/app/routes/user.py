"""User Health Portal REST endpoints strictly bound to femsense_health and USER role."""

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import get_health_db
from app.middleware.auth import require_user_role
from app.models.health_models import (
    ConsentRecord,
    HealthAssessment,
    HealthProfile,
    MenstrualCycle,
    SymptomLog,
    User,
)
from app.schemas.auth import AuthenticatedActor
from app.schemas.common import MessageResponse
from app.schemas.user import (
    ChatRequest,
    ChatResponse,
    ConsentRequest,
    ConsentResponse,
    CycleCreate,
    CyclePredictionResponse,
    CycleResponse,
    CycleTrendPoint,
    CycleUpdate,
    DeleteAccountRequest,
    HealthProfileResponse,
    HealthProfileUpsert,
    STANDARD_SYMPTOMS,
    SymptomCreate,
    SymptomResponse,
    SymptomUpdate,
    UserDashboardResponse,
)
from app.services.assessment_service import has_active_consent, run_health_assessment
from app.services.audit_service import log_health_event
from app.services.chat_service import run_assistant_chat
from app.services.cycle_service import (
    compute_cycle_prediction,
    ensure_no_cycle_overlap,
    recalculate_user_cycles,
    summarize_cycle_metrics,
)
from app.utils.security import ACCESS_COOKIE_NAME, CSRF_COOKIE_NAME, verify_password
from app.utils.validators import compute_bmi

router = APIRouter(prefix="/api/user", tags=["User Health Portal"])


def _bmi_guidance(age: int, bmi: float) -> str:
    if age < 18:
        return (
            "Adolescent BMI is NOT categorized using adult thresholds. Consult pediatric/adolescent "
            "age- and sex-specific growth percentiles (WHO/CDC)."
        )
    return (
        f"Calculated adult BMI is {bmi:.2f} kg/m^2 (informational anthropometric indicator only; "
        "not a standalone diagnostic measure)."
    )


def _profile_to_response(user: User, profile: HealthProfile) -> HealthProfileResponse:
    bmi_val = float(profile.bmi)
    return HealthProfileResponse(
        profile_id=profile.profile_id,
        user_id=profile.user_id,
        full_name=user.full_name,
        age=profile.age,
        height_cm=float(profile.height_cm),
        weight_kg=float(profile.weight_kg),
        bmi=bmi_val,
        bmi_guidance=_bmi_guidance(profile.age, bmi_val),
        blood_group=profile.blood_group,
        age_at_first_menstruation=profile.age_at_first_menstruation,
        medical_history=profile.medical_history,
        previously_diagnosed_conditions=profile.previously_diagnosed_conditions,
        hormonal_medication=profile.hormonal_medication,
        pregnancy_possibility=profile.pregnancy_possibility,
        is_synthetic_adolescent_case=profile.is_synthetic_adolescent_case,
        updated_at=profile.updated_at,
    )


def _assessment_to_dict(item: HealthAssessment) -> dict[str, Any]:
    return {
        "assessment_id": item.assessment_id,
        "assessment_status": item.assessment_status,
        "overall_concern": item.overall_concern,
        "summary": item.summary,
        "possible_conditions": item.possible_conditions,
        "supporting_symptoms": item.supporting_symptoms,
        "missing_information": item.missing_information,
        "warning_signs": item.warning_signs,
        "medical_sources": item.medical_sources,
        "next_step": item.next_step,
        "disclaimer": item.disclaimer,
        "llm_provider": item.llm_provider,
        "llm_model": item.llm_model,
        "knowledge_base_version": item.knowledge_base_version,
        "created_at": item.created_at,
    }


@router.get("/dashboard", response_model=UserDashboardResponse)
def get_user_dashboard(
    actor: AuthenticatedActor = Depends(require_user_role),
    health_db: Session = Depends(get_health_db),
) -> UserDashboardResponse:
    """Return personalized dashboard statistics computed directly from MySQL records."""
    user = health_db.get(User, actor.id)
    profile = health_db.scalar(select(HealthProfile).where(HealthProfile.user_id == actor.id))
    cycles_desc = list(
        health_db.scalars(
            select(MenstrualCycle)
            .where(MenstrualCycle.user_id == actor.id)
            .order_by(MenstrualCycle.period_start_date.desc(), MenstrualCycle.cycle_id.desc())
        )
    )
    symptoms_desc = list(
        health_db.scalars(
            select(SymptomLog)
            .where(SymptomLog.user_id == actor.id)
            .order_by(SymptomLog.recorded_date.desc(), SymptomLog.symptom_id.desc())
        )
    )
    latest_assessment = health_db.scalar(
        select(HealthAssessment)
        .where(HealthAssessment.user_id == actor.id)
        .order_by(HealthAssessment.created_at.desc(), HealthAssessment.assessment_id.desc())
        .limit(1)
    )

    last_date, avg_len, avg_bleed, regularity, reg_note = summarize_cycle_metrics(cycles_desc)
    prediction = compute_cycle_prediction(cycles_desc)
    cycles_asc = list(reversed(cycles_desc[:12]))
    trends = [
        CycleTrendPoint(
            period_start_date=c.period_start_date,
            cycle_length_days=c.cycle_length_days,
            bleeding_duration_days=c.bleeding_duration_days,
            pain_severity=c.pain_severity,
            flow_intensity=c.flow_intensity,
        )
        for c in cycles_asc
    ]

    return UserDashboardResponse(
        full_name=user.full_name if user else actor.full_name,
        has_profile=profile is not None,
        profile_age=profile.age if profile else None,
        bmi=float(profile.bmi) if profile else None,
        last_period_date=last_date,
        average_cycle_length_days=avg_len,
        average_bleeding_duration_days=avg_bleed,
        cycle_regularity=regularity,  # type: ignore[arg-type]
        cycle_regularity_note=reg_note,
        total_cycles_logged=len(cycles_desc),
        total_symptoms_logged=len(symptoms_desc),
        ai_consent_granted=has_active_consent(health_db, actor.id, "ai_external_processing"),
        cycle_prediction=prediction,
        recent_cycles=[
            CycleResponse(
                cycle_id=c.cycle_id,
                period_start_date=c.period_start_date,
                period_end_date=c.period_end_date,
                cycle_length_days=c.cycle_length_days,
                bleeding_duration_days=c.bleeding_duration_days,
                flow_intensity=c.flow_intensity,
                pain_severity=c.pain_severity,
                notes=c.notes,
                created_at=c.created_at,
                updated_at=c.updated_at,
            )
            for c in cycles_desc[:6]
        ],
        recent_symptoms=[
            SymptomResponse(
                symptom_id=s.symptom_id,
                symptom_name=s.symptom_name,
                symptom_status=s.symptom_status,
                severity=s.severity,
                duration=s.duration,
                recorded_date=s.recorded_date,
                clinical_context=s.clinical_context,
                notes=s.notes,
                created_at=s.created_at,
                updated_at=s.updated_at,
            )
            for s in symptoms_desc[:8]
        ],
        latest_assessment=_assessment_to_dict(latest_assessment) if latest_assessment else None,
        cycle_trends=trends,
    )


@router.get("/profile", response_model=HealthProfileResponse | None)
def get_profile(
    actor: AuthenticatedActor = Depends(require_user_role),
    health_db: Session = Depends(get_health_db),
) -> HealthProfileResponse | None:
    """Fetch authenticated user's health profile or null if not yet created."""
    user = health_db.get(User, actor.id)
    profile = health_db.scalar(select(HealthProfile).where(HealthProfile.user_id == actor.id))
    if user is None or profile is None:
        return None
    return _profile_to_response(user, profile)


@router.put("/profile", response_model=HealthProfileResponse)
def upsert_profile(
    payload: HealthProfileUpsert,
    actor: AuthenticatedActor = Depends(require_user_role),
    health_db: Session = Depends(get_health_db),
) -> HealthProfileResponse:
    """Create or update health profile with backend BMI calculation and minor-data safeguard."""
    settings = get_settings()
    user = health_db.get(User, actor.id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")

    if (
        payload.age < 18
        and not settings.ALLOW_REAL_MINOR_DATA
        and not (payload.is_synthetic_adolescent_case and user.is_synthetic_demo)
        and not payload.is_synthetic_adolescent_case
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=(
                "Real under-18 health data collection is disabled until verified guardian consent and "
                "safeguarding workflows are completed. Mark 'Synthetic Adolescent Academic Demo' only "
                "for non-real academic test cases."
            ),
        )

    if payload.full_name:
        user.full_name = payload.full_name.strip()

    bmi = compute_bmi(payload.height_cm, payload.weight_kg)
    profile = health_db.scalar(select(HealthProfile).where(HealthProfile.user_id == actor.id))

    if profile is None:
        profile = HealthProfile(
            user_id=actor.id,
            age=payload.age,
            height_cm=payload.height_cm,
            weight_kg=payload.weight_kg,
            bmi=bmi,
            blood_group=payload.blood_group,
            age_at_first_menstruation=payload.age_at_first_menstruation,
            medical_history=payload.medical_history,
            previously_diagnosed_conditions=payload.previously_diagnosed_conditions,
            hormonal_medication=payload.hormonal_medication,
            pregnancy_possibility=payload.pregnancy_possibility,
            is_synthetic_adolescent_case=payload.is_synthetic_adolescent_case,
        )
        health_db.add(profile)
        action = "PROFILE_CREATED"
    else:
        profile.age = payload.age
        profile.height_cm = payload.height_cm
        profile.weight_kg = payload.weight_kg
        profile.bmi = bmi
        profile.blood_group = payload.blood_group
        profile.age_at_first_menstruation = payload.age_at_first_menstruation
        profile.medical_history = payload.medical_history
        profile.previously_diagnosed_conditions = payload.previously_diagnosed_conditions
        profile.hormonal_medication = payload.hormonal_medication
        profile.pregnancy_possibility = payload.pregnancy_possibility
        profile.is_synthetic_adolescent_case = payload.is_synthetic_adolescent_case
        action = "PROFILE_UPDATED"

    log_health_event(
        health_db,
        user_id=actor.id,
        action=action,
        resource_type="health_profile",
    )
    health_db.commit()
    health_db.refresh(user)
    health_db.refresh(profile)
    return _profile_to_response(user, profile)


@router.get("/cycle-prediction", response_model=CyclePredictionResponse)
def get_cycle_prediction(
    actor: AuthenticatedActor = Depends(require_user_role),
    health_db: Session = Depends(get_health_db),
) -> CyclePredictionResponse:
    """Return deterministic next-period prediction from the authenticated user's MySQL history."""
    cycles_desc = list(
        health_db.scalars(
            select(MenstrualCycle)
            .where(MenstrualCycle.user_id == actor.id)
            .order_by(MenstrualCycle.period_start_date.desc(), MenstrualCycle.cycle_id.desc())
        )
    )
    return compute_cycle_prediction(cycles_desc)


@router.post("/chat", response_model=ChatResponse)
def chat_with_assistant(
    payload: ChatRequest,
    actor: AuthenticatedActor = Depends(require_user_role),
    health_db: Session = Depends(get_health_db),
) -> ChatResponse:
    """Answer user menstrual wellness questions using deterministic cycle prediction, RAG, and Gemini."""
    return run_assistant_chat(health_db, user_id=actor.id, payload=payload)


@router.get("/cycles", response_model=list[CycleResponse])
def list_cycles(
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    actor: AuthenticatedActor = Depends(require_user_role),
    health_db: Session = Depends(get_health_db),
) -> list[CycleResponse]:
    """Return user's own menstrual cycles ordered newest first."""
    rows = list(
        health_db.scalars(
            select(MenstrualCycle)
            .where(MenstrualCycle.user_id == actor.id)
            .order_by(MenstrualCycle.period_start_date.desc(), MenstrualCycle.cycle_id.desc())
            .offset(offset)
            .limit(limit)
        )
    )
    return [
        CycleResponse(
            cycle_id=c.cycle_id,
            period_start_date=c.period_start_date,
            period_end_date=c.period_end_date,
            cycle_length_days=c.cycle_length_days,
            bleeding_duration_days=c.bleeding_duration_days,
            flow_intensity=c.flow_intensity,
            pain_severity=c.pain_severity,
            notes=c.notes,
            created_at=c.created_at,
            updated_at=c.updated_at,
        )
        for c in rows
    ]


@router.post("/cycles", response_model=CycleResponse, status_code=status.HTTP_201_CREATED)
def create_cycle(
    payload: CycleCreate,
    actor: AuthenticatedActor = Depends(require_user_role),
    health_db: Session = Depends(get_health_db),
) -> CycleResponse:
    """Create a cycle record, validate non-overlap, and recalculate affected cycle metrics."""
    ensure_no_cycle_overlap(
        health_db,
        user_id=actor.id,
        start_date=payload.period_start_date,
        end_date=payload.period_end_date,
    )
    cycle = MenstrualCycle(
        user_id=actor.id,
        period_start_date=payload.period_start_date,
        period_end_date=payload.period_end_date,
        flow_intensity=payload.flow_intensity,
        pain_severity=payload.pain_severity,
        notes=payload.notes,
    )
    health_db.add(cycle)
    health_db.flush()
    recalculate_user_cycles(health_db, actor.id)
    health_db.commit()
    health_db.refresh(cycle)
    return CycleResponse(
        cycle_id=cycle.cycle_id,
        period_start_date=cycle.period_start_date,
        period_end_date=cycle.period_end_date,
        cycle_length_days=cycle.cycle_length_days,
        bleeding_duration_days=cycle.bleeding_duration_days,
        flow_intensity=cycle.flow_intensity,
        pain_severity=cycle.pain_severity,
        notes=cycle.notes,
        created_at=cycle.created_at,
        updated_at=cycle.updated_at,
    )


@router.put("/cycles/{cycle_id}", response_model=CycleResponse)
def update_cycle(
    cycle_id: int,
    payload: CycleUpdate,
    actor: AuthenticatedActor = Depends(require_user_role),
    health_db: Session = Depends(get_health_db),
) -> CycleResponse:
    """Update a user's own cycle record and recalculate consecutive cycle statistics."""
    cycle = health_db.get(MenstrualCycle, cycle_id)
    if cycle is None or cycle.user_id != actor.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cycle record not found.")

    ensure_no_cycle_overlap(
        health_db,
        user_id=actor.id,
        start_date=payload.period_start_date,
        end_date=payload.period_end_date,
        exclude_cycle_id=cycle_id,
    )

    cycle.period_start_date = payload.period_start_date
    cycle.period_end_date = payload.period_end_date
    cycle.flow_intensity = payload.flow_intensity
    cycle.pain_severity = payload.pain_severity
    cycle.notes = payload.notes

    recalculate_user_cycles(health_db, actor.id)
    health_db.commit()
    health_db.refresh(cycle)
    return CycleResponse(
        cycle_id=cycle.cycle_id,
        period_start_date=cycle.period_start_date,
        period_end_date=cycle.period_end_date,
        cycle_length_days=cycle.cycle_length_days,
        bleeding_duration_days=cycle.bleeding_duration_days,
        flow_intensity=cycle.flow_intensity,
        pain_severity=cycle.pain_severity,
        notes=cycle.notes,
        created_at=cycle.created_at,
        updated_at=cycle.updated_at,
    )


@router.delete("/cycles/{cycle_id}", response_model=MessageResponse)
def delete_cycle(
    cycle_id: int,
    actor: AuthenticatedActor = Depends(require_user_role),
    health_db: Session = Depends(get_health_db),
) -> MessageResponse:
    """Delete a user's own cycle record and recalculate remaining cycle statistics."""
    cycle = health_db.get(MenstrualCycle, cycle_id)
    if cycle is None or cycle.user_id != actor.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cycle record not found.")

    health_db.delete(cycle)
    health_db.flush()
    recalculate_user_cycles(health_db, actor.id)
    health_db.commit()
    return MessageResponse(message="Menstrual cycle record deleted and statistics recalculated.")


@router.get("/symptom-catalog", response_model=list[str])
def get_symptom_catalog() -> list[str]:
    """Return standard symptom tracker options."""
    return STANDARD_SYMPTOMS


@router.get("/symptoms", response_model=list[SymptomResponse])
def list_symptoms(
    limit: int = Query(default=150, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    actor: AuthenticatedActor = Depends(require_user_role),
    health_db: Session = Depends(get_health_db),
) -> list[SymptomResponse]:
    """Return user's own logged symptoms ordered newest first."""
    rows = list(
        health_db.scalars(
            select(SymptomLog)
            .where(SymptomLog.user_id == actor.id)
            .order_by(SymptomLog.recorded_date.desc(), SymptomLog.symptom_id.desc())
            .offset(offset)
            .limit(limit)
        )
    )
    return [
        SymptomResponse(
            symptom_id=s.symptom_id,
            symptom_name=s.symptom_name,
            symptom_status=s.symptom_status,
            severity=s.severity,
            duration=s.duration,
            recorded_date=s.recorded_date,
            clinical_context=s.clinical_context,
            notes=s.notes,
            created_at=s.created_at,
            updated_at=s.updated_at,
        )
        for s in rows
    ]


@router.post("/symptoms", response_model=SymptomResponse, status_code=status.HTTP_201_CREATED)
def create_symptom(
    payload: SymptomCreate,
    actor: AuthenticatedActor = Depends(require_user_role),
    health_db: Session = Depends(get_health_db),
) -> SymptomResponse:
    """Create a symptom log entry."""
    entry = SymptomLog(
        user_id=actor.id,
        symptom_name=payload.symptom_name,
        symptom_status=payload.symptom_status,
        severity=payload.severity,
        duration=payload.duration,
        recorded_date=payload.recorded_date,
        clinical_context=payload.clinical_context,
        notes=payload.notes,
    )
    health_db.add(entry)
    health_db.commit()
    health_db.refresh(entry)
    return SymptomResponse(
        symptom_id=entry.symptom_id,
        symptom_name=entry.symptom_name,
        symptom_status=entry.symptom_status,
        severity=entry.severity,
        duration=entry.duration,
        recorded_date=entry.recorded_date,
        clinical_context=entry.clinical_context,
        notes=entry.notes,
        created_at=entry.created_at,
        updated_at=entry.updated_at,
    )


@router.put("/symptoms/{symptom_id}", response_model=SymptomResponse)
def update_symptom(
    symptom_id: int,
    payload: SymptomUpdate,
    actor: AuthenticatedActor = Depends(require_user_role),
    health_db: Session = Depends(get_health_db),
) -> SymptomResponse:
    """Update a user's own symptom log entry."""
    entry = health_db.get(SymptomLog, symptom_id)
    if entry is None or entry.user_id != actor.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Symptom record not found.")

    entry.symptom_name = payload.symptom_name
    entry.symptom_status = payload.symptom_status
    entry.severity = payload.severity
    entry.duration = payload.duration
    entry.recorded_date = payload.recorded_date
    entry.clinical_context = payload.clinical_context
    entry.notes = payload.notes

    health_db.commit()
    health_db.refresh(entry)
    return SymptomResponse(
        symptom_id=entry.symptom_id,
        symptom_name=entry.symptom_name,
        symptom_status=entry.symptom_status,
        severity=entry.severity,
        duration=entry.duration,
        recorded_date=entry.recorded_date,
        clinical_context=entry.clinical_context,
        notes=entry.notes,
        created_at=entry.created_at,
        updated_at=entry.updated_at,
    )


@router.delete("/symptoms/{symptom_id}", response_model=MessageResponse)
def delete_symptom(
    symptom_id: int,
    actor: AuthenticatedActor = Depends(require_user_role),
    health_db: Session = Depends(get_health_db),
) -> MessageResponse:
    """Delete a user's own symptom log entry."""
    entry = health_db.get(SymptomLog, symptom_id)
    if entry is None or entry.user_id != actor.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Symptom record not found.")

    health_db.delete(entry)
    health_db.commit()
    return MessageResponse(message="Symptom log deleted.")


@router.get("/consent", response_model=list[ConsentResponse])
def list_consents(
    actor: AuthenticatedActor = Depends(require_user_role),
    health_db: Session = Depends(get_health_db),
) -> list[ConsentResponse]:
    """List current user consent records."""
    rows = list(
        health_db.scalars(
            select(ConsentRecord)
            .where(ConsentRecord.user_id == actor.id)
            .order_by(ConsentRecord.consent_id.desc())
        )
    )
    return [
        ConsentResponse(
            consent_id=c.consent_id,
            consent_type=c.consent_type,
            consent_status=c.consent_status,
            consent_version=c.consent_version,
            granted_at=c.granted_at,
            revoked_at=c.revoked_at,
        )
        for c in rows
    ]


@router.post("/consent", response_model=ConsentResponse)
def update_consent(
    payload: ConsentRequest,
    actor: AuthenticatedActor = Depends(require_user_role),
    health_db: Session = Depends(get_health_db),
) -> ConsentResponse:
    """Grant or revoke consent for data storage or external LLM processing."""
    from datetime import datetime, timezone

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    record = ConsentRecord(
        user_id=actor.id,
        consent_type=payload.consent_type,
        consent_status="granted" if payload.granted else "revoked",
        consent_version=payload.consent_version,
        granted_at=now,
        revoked_at=None if payload.granted else now,
    )
    health_db.add(record)
    log_health_event(
        health_db,
        user_id=actor.id,
        action="CONSENT_UPDATED",
        resource_type="consent_record",
        details=f"{payload.consent_type}={record.consent_status}",
    )
    health_db.commit()
    health_db.refresh(record)
    return ConsentResponse(
        consent_id=record.consent_id,
        consent_type=record.consent_type,
        consent_status=record.consent_status,
        consent_version=record.consent_version,
        granted_at=record.granted_at,
        revoked_at=record.revoked_at,
    )


@router.post("/assess-risk")
def assess_risk(
    actor: AuthenticatedActor = Depends(require_user_role),
    health_db: Session = Depends(get_health_db),
) -> dict[str, Any]:
    """Run evidence-grounded RAG + Gemini AI screening and deterministic safety checks."""
    assessment = run_health_assessment(health_db, user_id=actor.id)
    return _assessment_to_dict(assessment)


@router.get("/assessments")
def list_assessments(
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    actor: AuthenticatedActor = Depends(require_user_role),
    health_db: Session = Depends(get_health_db),
) -> list[dict[str, Any]]:
    """List authenticated user's persisted health assessments newest first."""
    rows = list(
        health_db.scalars(
            select(HealthAssessment)
            .where(HealthAssessment.user_id == actor.id)
            .order_by(HealthAssessment.created_at.desc(), HealthAssessment.assessment_id.desc())
            .offset(offset)
            .limit(limit)
        )
    )
    return [_assessment_to_dict(item) for item in rows]


@router.get("/assessments/{assessment_id}")
def get_assessment(
    assessment_id: int,
    actor: AuthenticatedActor = Depends(require_user_role),
    health_db: Session = Depends(get_health_db),
) -> dict[str, Any]:
    """Fetch a single assessment owned by the authenticated user."""
    item = health_db.get(HealthAssessment, assessment_id)
    if item is None or item.user_id != actor.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Assessment not found.")
    return _assessment_to_dict(item)


@router.delete("/account", response_model=MessageResponse)
def delete_own_account(
    payload: DeleteAccountRequest,
    response: Response,
    actor: AuthenticatedActor = Depends(require_user_role),
    health_db: Session = Depends(get_health_db),
) -> MessageResponse:
    """Permanently delete personal account and all cascaded private health data."""
    user = health_db.get(User, actor.id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")
    if payload.confirm_email.strip().lower() != user.email.lower():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Confirmation email does not match.")
    if not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid password.")

    log_health_event(
        health_db,
        user_id=None,
        action="USER_ACCOUNT_DELETED",
        resource_type="user",
        details="Personal health account and cascaded records purged by user request",
    )
    health_db.delete(user)
    health_db.commit()
    settings = get_settings()
    samesite = settings.COOKIE_SAMESITE.lower()
    response.delete_cookie(
        key=ACCESS_COOKIE_NAME, path="/", samesite=samesite, secure=settings.COOKIE_SECURE  # type: ignore[arg-type]
    )
    response.delete_cookie(
        key=CSRF_COOKIE_NAME, path="/", samesite=samesite, secure=settings.COOKIE_SECURE  # type: ignore[arg-type]
    )
    return MessageResponse(message="Account and all personal health records permanently deleted.")
