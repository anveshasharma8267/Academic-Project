"""Pydantic schemas for the Government Monitoring Portal."""

from datetime import date, datetime, time
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator


class GovActivityStatusUpdate(BaseModel):
    """Approve or reject a submitted NGO activity."""

    model_config = ConfigDict(extra="forbid")

    status: Literal["APPROVED", "REJECTED"]
    remarks: str | None = Field(default=None, max_length=2000)

    @model_validator(mode="after")
    def require_rejection_reason(self) -> "GovActivityStatusUpdate":
        if self.status == "REJECTED" and (not self.remarks or len(self.remarks.strip()) < 5):
            raise ValueError("Rejection reason (at least 5 characters) is required when rejecting an activity.")
        return self


class GovNgoSummary(BaseModel):
    """NGO summary inside government official's jurisdiction."""

    ngo_id: int
    ngo_name: str
    registration_number: str
    email: str
    phone: str
    state: str
    district: str
    address: str
    verification_status: str
    total_submitted_activities: int
    approved_activities: int
    pending_activities: int
    total_approved_participants: int
    total_approved_pads: int


class GovActivitySummary(BaseModel):
    """Public activity summary exposed to government officials (never includes participant PII)."""

    activity_id: int
    ngo_id: int
    ngo_name: str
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
    unique_beneficiaries_total: int
    pads_distributed_total: int
    evidence_count: int
    status: str
    rejection_reason: str | None
    submitted_at: datetime | None


class GovEvidenceItem(BaseModel):
    """Evidence reference exposed to government reviewers."""

    evidence_id: int
    file_name: str
    file_type: str
    file_size: int
    uploaded_at: datetime
    download_url: str


class GovVerificationItem(BaseModel):
    """Audit trail item for activity verification."""

    verification_id: int
    government_id: int
    reviewer_name: str
    previous_status: str
    updated_status: str
    remarks: str | None
    verified_at: datetime


class GovActivityDetail(GovActivitySummary):
    """Full activity inspection payload for government verification."""

    notes: str | None
    evidence_items: list[GovEvidenceItem]
    verification_logs: list[GovVerificationItem]


class DistrictCoverageItem(BaseModel):
    """District-wise monitoring aggregation."""

    district: str
    submitted_activities: int
    approved_activities: int
    pending_activities: int
    approved_participants: int
    approved_pads_distributed: int


class CategoryBreakdownItem(BaseModel):
    """Category-wise activity distribution."""

    activity_type: str
    total_activities: int
    approved_activities: int
    total_participants: int
    total_pads_distributed: int


class TrendSeriesItem(BaseModel):
    """Time-series bucket for daily/weekly/monthly activity analytics."""

    period: str
    submitted_activities: int
    approved_activities: int
    participant_attendances: int
    pads_distributed: int


class GovDashboardResponse(BaseModel):
    """Government monitoring dashboard distinguishing approved vs unverified records."""

    jurisdiction_state: str
    jurisdiction_district: str | None
    total_registered_ngos: int
    total_submitted_activities: int
    approved_activities: int
    pending_activities: int
    rejected_activities: int
    approved_participant_attendances: int
    unverified_participant_attendances: int
    approved_sanitary_pads_distributed: int
    unverified_sanitary_pads_distributed: int
    district_coverage: list[DistrictCoverageItem]
    recent_activities: list[GovActivitySummary]
    activity_trends: list[TrendSeriesItem]


class GovReportResponse(BaseModel):
    """Structured SQL-aggregated analytics report response."""

    granularity: str
    total_activities: int
    approved_activities: int
    total_participants: int
    average_participants_per_activity: float
    total_pads_distributed: int
    by_district: list[DistrictCoverageItem]
    by_category: list[CategoryBreakdownItem]
    timeline: list[TrendSeriesItem]
    rows: list[GovActivitySummary]
