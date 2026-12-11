"""Deterministic rule-based medical safety engine taking strict precedence over LLM output."""

from dataclasses import dataclass, field
from typing import Any


ACADEMIC_DISCLAIMER = (
    "Academic Demonstration Notice: FemSense AI is an educational health-information and "
    "RAG-assisted screening prototype. It is NOT a clinically validated medical device, does NOT "
    "provide confirmed medical diagnoses, and does NOT guarantee medical safety. Always consult "
    "a qualified healthcare professional for medical evaluation or emergencies."
)


@dataclass(frozen=True)
class SafetyRuleHit:
    """Documented deterministic safety rule trigger."""

    rule_id: str
    severity: str  # urgent_medical_attention | prompt_medical_evaluation | advisory
    message: str
    rationale: str
    reference_source: str


@dataclass
class SafetyEvaluation:
    """Deterministic safety check result applied before and after LLM generation."""

    urgent_triggered: bool = False
    min_overall_concern: str = "no_major_warning_signs_reported"
    warning_signs: list[str] = field(default_factory=list)
    advisories: list[str] = field(default_factory=list)
    rules_triggered: list[SafetyRuleHit] = field(default_factory=list)
    urgent_next_step: str | None = None


CONCERN_RANK = {
    "insufficient_information": 0,
    "no_major_warning_signs_reported": 1,
    "further_evaluation_recommended": 2,
    "prompt_medical_evaluation": 3,
    "urgent_medical_attention": 4,
}


def _norm(text: str) -> str:
    return text.strip().lower()


def evaluate_deterministic_safety(
    *,
    age: int | None,
    pregnancy_possibility: str,
    present_symptoms: dict[str, str],  # symptom_name -> severity
    latest_flow_intensity: str | None,
    latest_pain_severity: int | None,
    latest_bleeding_days: int | None,
) -> SafetyEvaluation:
    """Evaluate documented menstrual health safety rules deterministically.

    Args:
        age: User age (12-48) if profile exists.
        pregnancy_possibility: 'no', 'yes', or 'unsure'.
        present_symptoms: Mapping of symptom names with status='present' to severity.
        latest_flow_intensity: Latest cycle flow ('Light' | 'Moderate' | 'Heavy') or None.
        latest_pain_severity: Latest cycle pain (0-10) or None.
        latest_bleeding_days: Latest bleeding duration in days or None.
    """
    result = SafetyEvaluation()
    present_lower = {_norm(k): _norm(v) for k, v in present_symptoms.items()}

    has_dizziness = "dizziness" in present_lower
    has_fainting = "fainting" in present_lower
    has_heavy_bleeding = (
        "heavy bleeding" in present_lower
        or "prolonged bleeding" in present_lower
        or latest_flow_intensity == "Heavy"
        or (latest_bleeding_days is not None and latest_bleeding_days > 7)
    )
    has_pelvic_pain = (
        "pelvic pain" in present_lower
        or "severe menstrual cramps" in present_lower
        or (latest_pain_severity is not None and latest_pain_severity >= 7)
    )
    has_intermenstrual_bleeding = "bleeding between periods" in present_lower

    # Rule 1: Possible pregnancy paired with pelvic pain or abnormal/heavy bleeding or syncope
    if pregnancy_possibility in ("yes", "unsure") and (
        has_pelvic_pain or has_heavy_bleeding or has_intermenstrual_bleeding or has_dizziness or has_fainting
    ):
        hit = SafetyRuleHit(
            rule_id="RULE_PREGNANCY_PAIN_BLEEDING",
            severity="urgent_medical_attention",
            message=(
                "Possible pregnancy combined with pelvic pain, bleeding, dizziness, or fainting "
                "requires urgent clinical evaluation."
            ),
            rationale=(
                "Pelvic pain or vaginal bleeding when pregnancy is possible requires prompt medical "
                "assessment to rule out ectopic pregnancy or other urgent pregnancy complications."
            ),
            reference_source="NHS / ACOG Early Pregnancy Warning Guidance",
        )
        result.rules_triggered.append(hit)
        result.urgent_triggered = True
        result.warning_signs.append(hit.message)

    # Rule 2: Heavy or prolonged bleeding paired with dizziness or fainting
    if has_heavy_bleeding and (has_dizziness or has_fainting):
        hit = SafetyRuleHit(
            rule_id="RULE_HEAVY_BLEEDING_SYNCOPE",
            severity="urgent_medical_attention",
            message=(
                "Heavy or prolonged menstrual bleeding accompanied by dizziness or fainting "
                "warrants urgent medical attention."
            ),
            rationale=(
                "Orthostatic symptoms (dizziness/fainting) during heavy bleeding may signal acute "
                "blood loss or symptomatic anemia requiring immediate assessment."
            ),
            reference_source="NHS Heavy Periods & ACOG Acute Menstrual Bleeding Guidance",
        )
        result.rules_triggered.append(hit)
        result.urgent_triggered = True
        result.warning_signs.append(hit.message)

    # Rule 3: Fainting alone or severe pelvic pain (>=8/10 or severe + red-flag symptoms)
    severe_pain_symptom = (
        present_lower.get("pelvic pain") == "severe"
        or present_lower.get("severe menstrual cramps") == "severe"
        or (latest_pain_severity is not None and latest_pain_severity >= 8)
    )
    if has_fainting or (
        severe_pain_symptom and (has_dizziness or has_intermenstrual_bleeding or (latest_pain_severity or 0) >= 9)
    ):
        hit = SafetyRuleHit(
            rule_id="RULE_SEVERE_ACUTE_PAIN_OR_SYNCOPE",
            severity="urgent_medical_attention",
            message=(
                "Fainting or severe acute pelvic pain requires urgent in-person medical evaluation."
            ),
            rationale=(
                "Syncope or severe acute lower abdominal/pelvic pain may indicate urgent gynecological "
                "or systemic conditions that cannot be safely evaluated via screening questionnaires."
            ),
            reference_source="NHS Severe Abdominal/Pelvic Pain & ACOG Acute Care Guidance",
        )
        result.rules_triggered.append(hit)
        result.urgent_triggered = True
        result.warning_signs.append(hit.message)

    # Rule 4: Non-urgent high-concern indicators requiring prompt evaluation
    if severe_pain_symptom or has_intermenstrual_bleeding or present_lower.get("heavy bleeding") == "severe":
        hit = SafetyRuleHit(
            rule_id="RULE_PROMPT_EVALUATION_FEATURES",
            severity="prompt_medical_evaluation",
            message=(
                "Severe pain, severe heavy bleeding, or bleeding between periods warrants prompt "
                "evaluation by a healthcare professional."
            ),
            rationale=(
                "Persistent severe dysmenorrhea, intermenstrual bleeding, or severe menorrhagia requires "
                "targeted clinical history, physical exam, and diagnostic workup."
            ),
            reference_source="NICE NG88 Heavy Menstrual Bleeding & NHS Endometriosis/Fibroids Guidance",
        )
        result.rules_triggered.append(hit)
        if not result.urgent_triggered:
            result.warning_signs.append(hit.message)
        if CONCERN_RANK["prompt_medical_evaluation"] > CONCERN_RANK[result.min_overall_concern]:
            result.min_overall_concern = "prompt_medical_evaluation"

    # Rule 5: Adolescent-specific clinical framing (< 18)
    if age is not None and age < 18:
        hit = SafetyRuleHit(
            rule_id="RULE_ADOLESCENT_CONSIDERATION",
            severity="advisory",
            message=(
                "Adolescent menstrual cycles can remain irregular during the first years after menarche; "
                "pediatric/adolescent specialist interpretation is needed rather than adult diagnostic cutoffs."
            ),
            rationale=(
                "ACOG and the International PCOS Guideline emphasize physiological HPO-axis immaturity "
                "and prohibit applying adult PCOS ultrasound or adult BMI cutoffs directly to adolescents."
            ),
            reference_source="ACOG Menstruation in Girls and Adolescents & International PCOS Guideline",
        )
        result.rules_triggered.append(hit)
        result.advisories.append(hit.message)

    if result.urgent_triggered:
        result.min_overall_concern = "urgent_medical_attention"
        result.urgent_next_step = (
            "Seek urgent medical evaluation promptly at an emergency department or urgent care clinic, "
            "especially if you experience fainting, severe pain, heavy soaking bleeding, or possible pregnancy."
        )

    return result


def enforce_safety_precedence(
    llm_result: dict[str, Any],
    safety: SafetyEvaluation,
) -> dict[str, Any]:
    """Ensure deterministic safety flags and minimum concern level override LLM output."""
    merged = dict(llm_result)
    existing_warnings = list(merged.get("warning_signs") or [])
    for msg in safety.warning_signs:
        if msg not in existing_warnings:
            existing_warnings.insert(0, msg)
    merged["warning_signs"] = existing_warnings

    llm_concern = str(merged.get("overall_concern", "insufficient_information"))
    llm_rank = CONCERN_RANK.get(llm_concern, 0)
    min_rank = CONCERN_RANK.get(safety.min_overall_concern, 0)

    if safety.urgent_triggered:
        merged["overall_concern"] = "urgent_medical_attention"
        if safety.urgent_next_step:
            merged["next_step"] = safety.urgent_next_step
    elif llm_rank < min_rank and llm_concern != "insufficient_information":
        merged["overall_concern"] = safety.min_overall_concern

    if safety.advisories:
        missing = list(merged.get("missing_information") or [])
        for adv in safety.advisories:
            if adv not in missing:
                missing.append(adv)
        merged["missing_information"] = missing

    merged["disclaimer"] = ACADEMIC_DISCLAIMER
    return merged
