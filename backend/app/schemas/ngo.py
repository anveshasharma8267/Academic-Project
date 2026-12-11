"""Pydantic schemas for the NGO Field Portal."""

from datetime import date, datetime, time
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


ActivityCategory = Literal[
    "Menstrual awareness session",
    "Sanitary pad distribution",
    "Hygiene awareness workshop",
    "Community outreach programme",
    "School awareness programme",
]


class ActivityCreate(BaseModel):
    """Create a new NGO field activity (saved as DRAFT by default)."""

    model_config = ConfigDict(extra="forbid")

    event_title: str = Field(..., min_length=3, max_length=200)
    activity_type: ActivityCategory
    description: str = Field(..., min_length=10, max_length=4000)
    event_date: date
    event_time: time
    state: str = Field(..., min_length=2, max_length=100)
    district: str = Field(..., min_length=2, max_length=100)
    city_or_village: str = Field(..., min_length=2, max_length=150)
    venue: str = Field(..., min_length=2, max_length=200)
    latitude: Decimal | None = Field(default=None, ge=Decimal("-90"), le=Decimal("90"))
    longitude: Decimal | None = Field(default=None, ge=Decimal("-180"), le=Decimal("180"))
    location_source: Literal["device_gps", "manual_entry", "unset"] = "unset"
    gps_accuracy: Decimal | None = Field(default=None, ge=Decimal("0"), le=Decimal("50000"))
    participant_count: int = Field(default=0, ge=0, le=100000)
    pads_distributed_planned: int = Field(default=0, ge=0, le=500000)
    notes: str | None = Field(default=None, max_length=2000)

    @model_validator(mode="after")
    def validate_coordinates(self) -> "ActivityCreate":
        if (self.latitude is None) != (self.longitude is None):
            raise ValueError("Both latitude and longitude must be provided together.")
        if self.latitude is not None and self.location_source == "unset":
            self.location_source = "manual_entry"
        return self


class ActivityUpdate(ActivityCreate):
    """Update a DRAFT or REJECTED NGO field activity."""


class AttendanceCreate(BaseModel):
    """Record aggregate or consented adult attendance."""

    model_config = ConfigDict(extra="forbid")

    attendees_recorded: int = Field(default=1, ge=1, le=50000)
    is_unique_beneficiary: bool = True
    is_minor_group: bool = False
    participant_name: str | None = Field(default=None, max_length=150)
    phone_number: str | None = Field(default=None, max_length=30)
    photograph_url: str | None = Field(default=None, max_length=500)
    consent_status: Literal["anonymous_aggregate", "consented", "not_provided"] = "anonymous_aggregate"
    attendance_date: date

    @model_validator(mode="after")
    def validate_privacy_and_consent(self) -> "AttendanceCreate":
        has_pii = any(
            bool(v and str(v).strip())
            for v in (self.participant_name, self.phone_number, self.photograph_url)
        )
        if self.is_minor_group and has_pii:
            raise ValueError(
                "Identifiable participant details or photographs cannot be collected for minor groups."
            )
        if has_pii and self.consent_status != "consented":
            raise ValueError(
                "Participant name, phone number, or photograph requires explicit 'consented' status."
            )
        if has_pii and self.attendees_recorded > 1:
            raise ValueError("Individual consented details apply to 1 participant entry at a time.")
        return self


class AttendanceResponse(BaseModel):
    """Attendance entry returned to owning NGO."""

    attendance_id: int
    activity_id: int
    attendees_recorded: int
    is_unique_beneficiary: bool
    is_minor_group: bool
    participant_name: str | None
    phone_number: str | None
    photograph_url: str | None
    consent_status: str
    attendance_date: date
    created_at: datetime


class DistributionCreate(BaseModel):
    """Record sanitary pad distribution for an NGO activity."""

    model_config = ConfigDict(extra="forbid")

    pads_distributed: int = Field(..., ge=1, le=500000)
    participant_count: int = Field(..., ge=1, le=50000)
    distribution_date: date
    notes: str | None = Field(default=None, max_length=1000)

    @field_validator("distribution_date")
    @classmethod
    def check_date(cls, value: date) -> date:
        if value > date.today():
            raise ValueError("Distribution date cannot be in the future.")
        return value


class DistributionResponse(BaseModel):
    """Sanitary pad distribution record."""

    distribution_id: int
    activity_id: int
    pads_distributed: int
    participant_count: int
    distribution_date: date
    notes: str | None
    created_at: datetime


class EvidenceResponse(BaseModel):
    """Evidence image metadata (served via authorized endpoint)."""

    evidence_id: int
    activity_id: int
    file_name: str
    file_type: str
    file_size: int
    captured_at: datetime | None
    uploaded_at: datetime
    download_url: str


class VerificationLogResponse(BaseModel):
    """Status transition history record."""

    verification_id: int
    activity_id: int
    government_id: int
    previous_status: str
    updated_status: str
    remarks: str | None
    verified_at: datetime


class ActivityResponse(BaseModel):
    """NGO activity record with computed attendance & distribution totals."""

    activity_id: int
    ngo_id: int
    created_by: int
    event_title: str
    activity_type: str
    description: str
    event_date: date
    event_time: time
    state: str
    district: str
    city_or_village: str
    venue: str
    latitude: float | None
    longitude: float | None
    location_source: str
    gps_accuracy: float | None
    participant_count: int
    pads_distributed_planned: int
    logged_attendance_total: int
    unique_beneficiaries_total: int
    pads_distributed_total: int
    evidence_count: int
    notes: str | None
    status: str
    rejection_reason: str | None
    submitted_at: datetime | None
    created_at: datetime
    updated_at: datetime


class ActivityDetailResponse(ActivityResponse):
    """Full activity detail view for owning NGO."""

    attendance_records: list[AttendanceResponse]
    distribution_records: list[DistributionResponse]
    evidence_items: list[EvidenceResponse]
    verification_logs: list[VerificationLogResponse]


class NgoProfileResponse(BaseModel):
    """NGO organization profile & worker info."""

    ngo_id: int
    ngo_name: str
    registration_number: str
    email: str
    phone: str
    state: str
    district: str
    address: str
    verification_status: str
    worker_name: str
    worker_email: str


class NgoTrendPoint(BaseModel):
    """Monthly activity trend point for NGO dashboard."""

    period: str
    activities_count: int
    attendances_count: int
    pads_distributed: int


class NgoDashboardResponse(BaseModel):
    """Database-calculated KPI summary for the NGO Field Portal."""

    ngo_name: str
    total_activities: int
    draft_activities: int
    pending_activities: int
    approved_activities: int
    rejected_activities: int
    total_participant_attendances: int
    total_unique_beneficiaries: int
    total_sanitary_pads_distributed: int
    recent_activities: list[ActivityResponse]
    activity_trends: list[NgoTrendPoint]
