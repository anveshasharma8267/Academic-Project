"""Pydantic schemas for User Health Portal endpoints."""

from datetime import date, datetime
from decimal import Decimal
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator


STANDARD_SYMPTOMS = [
    "Irregular periods",
    "Missed periods",
    "Heavy bleeding",
    "Prolonged bleeding",
    "Severe menstrual cramps",
    "Pelvic pain",
    "Acne",
    "Excessive facial or body hair",
    "Hair thinning or hair loss",
    "Skin darkening",
    "Unexpected weight gain",
    "Fatigue",
    "Bloating",
    "Lower back pain",
    "Pain during bowel movements",
    "Bleeding between periods",
    "Dizziness",
    "Fainting",
]


class HealthProfileUpsert(BaseModel):
    """Create or update personal health profile."""

    model_config = ConfigDict(extra="forbid")

    full_name: str | None = Field(default=None, min_length=2, max_length=150)
    age: int = Field(..., ge=12, le=48)
    height_cm: Decimal = Field(..., ge=Decimal("100.00"), le=Decimal("230.00"))
    weight_kg: Decimal = Field(..., ge=Decimal("25.00"), le=Decimal("250.00"))
    blood_group: Literal["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] | None = None
    age_at_first_menstruation: int | None = Field(default=None, ge=7, le=25)
    medical_history: str | None = Field(default=None, max_length=2000)
    previously_diagnosed_conditions: str | None = Field(default=None, max_length=2000)
    hormonal_medication: bool = False
    pregnancy_possibility: Literal["no", "yes", "unsure"] = "no"
    is_synthetic_adolescent_case: bool = False

    @model_validator(mode="after")
    def validate_menarche_age(self) -> "HealthProfileUpsert":
        if self.age_at_first_menstruation is not None and self.age_at_first_menstruation > self.age:
            raise ValueError("Age at first menstruation cannot exceed current age.")
        return self


class HealthProfileResponse(BaseModel):
    """Health profile response including backend-computed BMI and age-appropriate note."""

    profile_id: int
    user_id: int
    full_name: str
    age: int
    height_cm: float
    weight_kg: float
    bmi: float
    bmi_guidance: str
    blood_group: str | None
    age_at_first_menstruation: int | None
    medical_history: str | None
    previously_diagnosed_conditions: str | None
    hormonal_medication: bool
    pregnancy_possibility: str
    is_synthetic_adolescent_case: bool
    updated_at: datetime


class CycleCreate(BaseModel):
    """Create a menstrual cycle record."""

    model_config = ConfigDict(extra="forbid")

    period_start_date: date
    period_end_date: date | None = None
    flow_intensity: Literal["Light", "Moderate", "Heavy"]
    pain_severity: int = Field(..., ge=0, le=10)
    notes: str | None = Field(default=None, max_length=1000)

    @field_validator("period_start_date")
    @classmethod
    def start_not_future(cls, value: date) -> date:
        if value > date.today():
            raise ValueError("Period start date cannot be in the future.")
        return value

    @model_validator(mode="after")
    def check_dates(self) -> "CycleCreate":
        if self.period_end_date is not None:
            if self.period_end_date > date.today():
                raise ValueError("Period end date cannot be in the future.")
            if self.period_end_date < self.period_start_date:
                raise ValueError("Period end date cannot be earlier than start date.")
            if (self.period_end_date - self.period_start_date).days > 45:
                raise ValueError("Single period duration cannot exceed 45 days; check entered dates.")
        return self


class CycleUpdate(BaseModel):
    """Update an existing menstrual cycle record."""

    model_config = ConfigDict(extra="forbid")

    period_start_date: date
    period_end_date: date | None = None
    flow_intensity: Literal["Light", "Moderate", "Heavy"]
    pain_severity: int = Field(..., ge=0, le=10)
    notes: str | None = Field(default=None, max_length=1000)

    @field_validator("period_start_date")
    @classmethod
    def start_not_future(cls, value: date) -> date:
        if value > date.today():
            raise ValueError("Period start date cannot be in the future.")
        return value

    @model_validator(mode="after")
    def check_dates(self) -> "CycleUpdate":
        if self.period_end_date is not None:
            if self.period_end_date > date.today():
                raise ValueError("Period end date cannot be in the future.")
            if self.period_end_date < self.period_start_date:
                raise ValueError("Period end date cannot be earlier than start date.")
            if (self.period_end_date - self.period_start_date).days > 45:
                raise ValueError("Single period duration cannot exceed 45 days; check entered dates.")
        return self


class CycleResponse(BaseModel):
    """Menstrual cycle record returned by API."""

    cycle_id: int
    period_start_date: date
    period_end_date: date | None
    cycle_length_days: int | None
    bleeding_duration_days: int | None
    flow_intensity: str
    pain_severity: int
    notes: str | None
    created_at: datetime
    updated_at: datetime


class SymptomCreate(BaseModel):
    """Create a symptom log entry."""

    model_config = ConfigDict(extra="forbid")

    symptom_name: str = Field(..., min_length=2, max_length=120)
    symptom_status: Literal["present", "absent", "unknown"]
    severity: Literal["none", "mild", "moderate", "severe"] = "mild"
    duration: str | None = Field(default=None, max_length=80)
    recorded_date: date
    clinical_context: dict[str, Any] | None = None
    notes: str | None = Field(default=None, max_length=1000)

    @field_validator("symptom_name")
    @classmethod
    def strip_symptom(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Symptom name is required.")
        return cleaned

    @field_validator("recorded_date")
    @classmethod
    def not_future(cls, value: date) -> date:
        if value > date.today():
            raise ValueError("Symptom recorded date cannot be in the future.")
        return value

    @model_validator(mode="after")
    def normalize_severity(self) -> "SymptomCreate":
        if self.symptom_status in ("absent", "unknown"):
            self.severity = "none"
        return self


class SymptomUpdate(SymptomCreate):
    """Update an existing symptom log entry."""


class SymptomResponse(BaseModel):
    """Symptom log record returned by API."""

    symptom_id: int
    symptom_name: str
    symptom_status: str
    severity: str
    duration: str | None
    recorded_date: date
    clinical_context: dict[str, Any] | None
    notes: str | None
    created_at: datetime
    updated_at: datetime


class ConsentRequest(BaseModel):
    """Grant or revoke consent for data storage or external AI processing."""

    model_config = ConfigDict(extra="forbid")

    consent_type: Literal["ai_external_processing", "health_data_storage"]
    granted: bool
    consent_version: str = Field(default="1.0", max_length=40)


class ConsentResponse(BaseModel):
    """Consent status record."""

    consent_id: int
    consent_type: str
    consent_status: str
    consent_version: str
    granted_at: datetime
    revoked_at: datetime | None


class DeleteAccountRequest(BaseModel):
    """Verified personal account & health data deletion request."""

    model_config = ConfigDict(extra="forbid")

    confirm_email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)


class CycleTrendPoint(BaseModel):
    """Data point for historical cycle length and bleeding duration charts."""

    period_start_date: date
    cycle_length_days: int | None
    bleeding_duration_days: int | None
    pain_severity: int
    flow_intensity: str


class SuspiciousIntervalItem(BaseModel):
    """Flagged unusual cycle interval surfaced to the user without silent deletion."""

    start_date: date
    next_start_date: date
    interval_days: int
    note: str


class CyclePredictionResponse(BaseModel):
    """Deterministic next-period prediction computed strictly from user's MySQL history."""

    last_recorded_period_start: date | None
    estimated_next_period_date: date | None
    estimated_period_end_date: date | None
    estimated_range_start: date | None
    estimated_range_end: date | None
    average_cycle_length: float | None
    average_period_duration: float | None
    recorded_cycles_count: int
    valid_intervals_count: int
    intervals_used: list[int]
    days_remaining: int | None
    cycle_variability_days: int | None
    prediction_status: Literal[
        "insufficient_history",
        "limited_history",
        "regular",
        "irregular",
        "overdue",
    ]
    current_cycle_day: int | None
    current_cycle_status: str
    uncertainty_message: str
    suspicious_intervals: list[SuspiciousIntervalItem] = Field(default_factory=list)
    disclaimer: str


class UserDashboardResponse(BaseModel):
    """Real MySQL-computed user portal dashboard summary."""

    full_name: str
    has_profile: bool
    profile_age: int | None
    bmi: float | None
    last_period_date: date | None
    average_cycle_length_days: float | None
    average_bleeding_duration_days: float | None
    cycle_regularity: Literal["regular", "irregular", "insufficient_data"]
    cycle_regularity_note: str
    total_cycles_logged: int
    total_symptoms_logged: int
    ai_consent_granted: bool
    cycle_prediction: CyclePredictionResponse
    recent_cycles: list[CycleResponse]
    recent_symptoms: list[SymptomResponse]
    latest_assessment: dict[str, Any] | None
    cycle_trends: list[CycleTrendPoint]


class ChatTurn(BaseModel):
    """Single message turn inside FemSense Assistant conversation."""

    role: Literal["user", "assistant"]
    content: str = Field(..., min_length=1, max_length=4000)


class ChatRequest(BaseModel):
    """Conversational AI assistant request payload."""

    model_config = ConfigDict(extra="forbid")

    message: str = Field(..., min_length=1, max_length=2000)
    history: list[ChatTurn] = Field(default_factory=list, max_length=16)

    @field_validator("message")
    @classmethod
    def clean_message(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Message cannot be empty.")
        return cleaned


class ChatSourceRef(BaseModel):
    """Verified ChromaDB medical source cited in chat."""

    source_id: str
    title: str
    organization: str
    source_url: str


class ChatResponse(BaseModel):
    """Verified conversational response from FemSense Assistant."""

    reply: str
    sources: list[ChatSourceRef] = Field(default_factory=list)
    warning_signs: list[str] = Field(default_factory=list)
    used_cycle_prediction: bool = False
    model_used: str
    disclaimer: str
