"""End-to-end orchestration for evidence-grounded RAG + Gemini menstrual health assessment."""

from typing import Any

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.models.health_models import (
    ConsentRecord,
    HealthAssessment,
    HealthProfile,
    MenstrualCycle,
    SymptomLog,
)
from app.services.audit_service import log_health_event
from app.services.cycle_service import summarize_cycle_metrics
from app.services.llm_service import (
    SYSTEM_PROMPT,
    build_deidentified_prompt,
    build_unavailable_or_insufficient_assessment,
    get_llm_provider,
    validate_and_ground_assessment,
)
from app.services.rag_service import RagService
from app.services.safety_service import evaluate_deterministic_safety


def has_active_consent(db: Session, user_id: int, consent_type: str) -> bool:
    """Return True if the latest consent record for consent_type is granted."""
    latest = db.scalar(
        select(ConsentRecord)
        .where(ConsentRecord.user_id == user_id, ConsentRecord.consent_type == consent_type)
        .order_by(ConsentRecord.consent_id.desc())
        .limit(1)
    )
    return latest is not None and latest.consent_status == "granted"


def _persist_assessment(
    db: Session,
    *,
    user_id: int,
    payload: dict[str, Any],
    provider_name: str,
    model_name: str,
    kb_version: str,
) -> HealthAssessment:
    record = HealthAssessment(
        user_id=user_id,
        assessment_status=payload["assessment_status"],
        overall_concern=payload["overall_concern"],
        summary=payload["summary"],
        possible_conditions=payload["possible_conditions"],
        supporting_symptoms=payload["supporting_symptoms"],
        missing_information=payload["missing_information"],
        warning_signs=payload["warning_signs"],
        medical_sources=payload["medical_sources"],
        next_step=payload["next_step"],
        disclaimer=payload["disclaimer"],
        llm_provider=provider_name,
        llm_model=model_name,
        knowledge_base_version=kb_version,
    )
    db.add(record)
    db.flush()
    log_health_event(
        db,
        user_id=user_id,
        action="ASSESSMENT_GENERATED",
        resource_type="health_assessment",
        resource_id=str(record.assessment_id),
        details=f"status={record.assessment_status}; concern={record.overall_concern}",
    )
    db.commit()
    db.refresh(record)
    return record


def run_health_assessment(
    health_db: Session,
    *,
    user_id: int,
    rag_service: RagService | None = None,
    llm_provider=None,
) -> HealthAssessment:
    """Execute the complete 18-step screening workflow strictly using de-identified data."""
    if not has_active_consent(health_db, user_id, "ai_external_processing"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=(
                "Informed consent for AI-assisted external processing is required before running an "
                "assessment. Please review and grant AI processing consent in Settings or Assessment."
            ),
        )

    settings = get_settings()
    profile = health_db.scalar(select(HealthProfile).where(HealthProfile.user_id == user_id))
    cycles_desc = list(
        health_db.scalars(
            select(MenstrualCycle)
            .where(MenstrualCycle.user_id == user_id)
            .order_by(MenstrualCycle.period_start_date.desc(), MenstrualCycle.cycle_id.desc())
        )
    )
    symptoms_desc = list(
        health_db.scalars(
            select(SymptomLog)
            .where(SymptomLog.user_id == user_id)
            .order_by(SymptomLog.recorded_date.desc(), SymptomLog.symptom_id.desc())
        )
    )

    if (
        profile is not None
        and profile.age < 18
        and not (settings.ALLOW_REAL_MINOR_DATA or profile.is_synthetic_adolescent_case)
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Under-18 health data processing requires verified guardian consent and safeguarding review.",
        )

    # Deduplicate most recent status per symptom name
    latest_by_symptom: dict[str, SymptomLog] = {}
    for s in symptoms_desc:
        key = s.symptom_name.strip()
        if key not in latest_by_symptom:
            latest_by_symptom[key] = s

    present_symptoms: dict[str, str] = {}
    absent_symptoms: list[str] = []
    unknown_symptoms: list[str] = []
    symptom_details: list[dict[str, Any]] = []

    for sym_name, sym_row in latest_by_symptom.items():
        if sym_row.symptom_status == "present":
            present_symptoms[sym_name] = sym_row.severity
            symptom_details.append(
                {
                    "symptom": sym_name,
                    "severity": sym_row.severity,
                    "duration": sym_row.duration,
                    "recorded_date": sym_row.recorded_date.isoformat(),
                }
            )
        elif sym_row.symptom_status == "absent":
            absent_symptoms.append(sym_name)
        else:
            unknown_symptoms.append(sym_name)

    last_period_date, avg_cycle_len, avg_bleeding_days, regularity, regularity_note = summarize_cycle_metrics(
        cycles_desc
    )
    latest_cycle = cycles_desc[0] if cycles_desc else None

    missing_info: list[str] = []
    if profile is None:
        missing_info.append("Personal health profile (age, height, weight, menarche age, medical history) is not completed.")
    if not cycles_desc:
        missing_info.append("No menstrual cycles have been logged yet.")
    elif len(cycles_desc) < 3:
        missing_info.append("Fewer than 3 menstrual cycles logged; cycle regularity patterns are limited.")
    if not present_symptoms and not absent_symptoms:
        missing_info.append("No symptom logs recorded yet.")

    pregnancy_possibility = profile.pregnancy_possibility if profile else "no"
    safety = evaluate_deterministic_safety(
        age=profile.age if profile else None,
        pregnancy_possibility=pregnancy_possibility,
        present_symptoms=present_symptoms,
        latest_flow_intensity=latest_cycle.flow_intensity if latest_cycle else None,
        latest_pain_severity=latest_cycle.pain_severity if latest_cycle else None,
        latest_bleeding_days=latest_cycle.bleeding_duration_days if latest_cycle else None,
    )

    provider = llm_provider or get_llm_provider()
    rag = rag_service or RagService()

    # Check if there is enough user health input to assess meaningfully
    if profile is None and not cycles_desc and not present_symptoms:
        payload = build_unavailable_or_insufficient_assessment(
            status_value="insufficient_information",
            summary="Insufficient menstrual history, profile, and symptom information to perform an evidence-grounded screening.",
            missing_information=missing_info,
            next_step="Complete your health profile, log menstrual cycle records, and record any current symptoms before running an assessment.",
            safety=safety,
        )
        return _persist_assessment(
            health_db,
            user_id=user_id,
            payload=payload,
            provider_name=provider.provider_name,
            model_name=provider.model_name,
            kb_version="not_queried",
        )

    # Build de-identified retrieval query for ChromaDB
    query_terms = list(present_symptoms.keys())
    if regularity == "irregular":
        query_terms.append("irregular menstrual cycles")
    if latest_cycle and latest_cycle.flow_intensity == "Heavy":
        query_terms.append("heavy menstrual bleeding menorrhagia")
    if latest_cycle and latest_cycle.pain_severity >= 6:
        query_terms.append("severe menstrual cramps pelvic pain dysmenorrhea")
    if profile and profile.age < 18:
        query_terms.append("adolescent menstrual health")
    if not query_terms:
        query_terms.append("normal menstrual cycle patterns PCOS endometriosis uterine fibroids")

    retrieval_query = " ".join(query_terms)
    kb_version, retrieved_chunks = rag.retrieve(retrieval_query)

    if not retrieved_chunks:
        payload = build_unavailable_or_insufficient_assessment(
            status_value="insufficient_information",
            summary=(
                "Medical knowledge base returned no verified guideline passages above the relevance threshold. "
                "No AI disease assessment was generated without verified evidence."
            ),
            missing_information=missing_info
            + ["Ensure verified medical guidelines have been ingested into ChromaDB via scripts/ingest_documents.py."],
            next_step="Consult a qualified healthcare professional if symptoms persist, or index the verified medical knowledge base.",
            safety=safety,
        )
        return _persist_assessment(
            health_db,
            user_id=user_id,
            payload=payload,
            provider_name=provider.provider_name,
            model_name=provider.model_name,
            kb_version=kb_version,
        )

    if not provider.is_configured():
        summary_text = (
            "Urgent warning signs were detected by deterministic clinical safety rules. Live AI narrative "
            "interpretation is currently unavailable because GEMINI_API_KEY is not configured."
            if safety.urgent_triggered
            else "Live AI health assessment is currently unavailable because the configured LLM API key "
            "(GEMINI_API_KEY) is not set. No fabricated assessment was generated."
        )
        payload = build_unavailable_or_insufficient_assessment(
            status_value="unavailable",
            summary=summary_text,
            missing_information=missing_info,
            next_step=(
                "Seek prompt or urgent medical attention if you are experiencing warning signs, or configure GEMINI_API_KEY in backend/.env."
            ),
            safety=safety,
            retrieved_chunks=retrieved_chunks,
        )
        return _persist_assessment(
            health_db,
            user_id=user_id,
            payload=payload,
            provider_name=provider.provider_name,
            model_name=provider.model_name,
            kb_version=kb_version,
        )

    # Strictly de-identified context (NEVER include name, email, phone, or user_id)
    deidentified_context: dict[str, Any] = {
        "age": profile.age if profile else None,
        "age_group": "adolescent_under_18" if (profile and profile.age < 18) else "adult_18_to_48",
        "bmi": float(profile.bmi) if (profile and profile.age >= 18) else None,
        "bmi_note": (
            "Adult BMI omitted for adolescent; use pediatric growth percentiles."
            if (profile and profile.age < 18)
            else "Standard adult BMI metric."
        ),
        "age_at_first_menstruation": profile.age_at_first_menstruation if profile else None,
        "hormonal_medication": profile.hormonal_medication if profile else None,
        "pregnancy_possibility": pregnancy_possibility,
        "previously_diagnosed_conditions_untrusted": profile.previously_diagnosed_conditions if profile else None,
        "relevant_medical_history_untrusted": profile.medical_history if profile else None,
        "cycle_statistics": {
            "total_cycles_logged": len(cycles_desc),
            "last_period_date": last_period_date.isoformat() if last_period_date else None,
            "average_cycle_length_days": avg_cycle_len,
            "average_bleeding_duration_days": avg_bleeding_days,
            "cycle_regularity": regularity,
            "regularity_note": regularity_note,
            "latest_flow_intensity": latest_cycle.flow_intensity if latest_cycle else None,
            "latest_pain_severity_0_to_10": latest_cycle.pain_severity if latest_cycle else None,
        },
        "present_symptoms": symptom_details,
        "explicitly_absent_symptoms": absent_symptoms,
        "unknown_symptoms": unknown_symptoms,
        "deterministic_safety_flags": [
            {"rule_id": r.rule_id, "severity": r.severity, "message": r.message}
            for r in safety.rules_triggered
        ],
        "identified_missing_information": missing_info,
    }

    prompt = build_deidentified_prompt(
        deidentified_patient_context=deidentified_context,
        retrieved_chunks=retrieved_chunks,
    )

    try:
        llm_result = provider.generate_assessment(system_prompt=SYSTEM_PROMPT, user_prompt=prompt)
        final_payload = validate_and_ground_assessment(
            llm_output=llm_result,
            retrieved_chunks=retrieved_chunks,
            safety=safety,
        )
    except Exception:
        # Never expose raw exception secrets or fake assessment output
        final_payload = build_unavailable_or_insufficient_assessment(
            status_value="unavailable",
            summary=(
                "The configured LLM service failed or timed out while generating the assessment. "
                "Deterministic safety checks and retrieved verified sources remain preserved."
            ),
            missing_information=missing_info,
            next_step=(
                "Try again shortly, and consult a healthcare professional directly for any concerning symptoms."
            ),
            safety=safety,
            retrieved_chunks=retrieved_chunks,
        )

    return _persist_assessment(
        health_db,
        user_id=user_id,
        payload=final_payload,
        provider_name=provider.provider_name,
        model_name=provider.model_name,
        kb_version=kb_version,
    )
