"""SQLAlchemy 2.x ORM models for Database B: femsense_welfare."""

from datetime import date, datetime, time
from decimal import Decimal

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    Enum,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    Time,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import WelfareBase


ACTIVITY_CATEGORIES = (
    "Menstrual awareness session",
    "Sanitary pad distribution",
    "Hygiene awareness workshop",
    "Community outreach programme",
    "School awareness programme",
)


class NgoProfile(WelfareBase):
    """Registered NGO organization participating in menstrual welfare programmes."""

    __tablename__ = "ngo_profiles"
    __table_args__ = (Index("ix_ngo_state_district", "state", "district"),)

    ngo_id: Mapped[int] = mapped_column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    ngo_name: Mapped[str] = mapped_column(String(200), nullable=False)
    registration_number: Mapped[str] = mapped_column(String(100), nullable=False, unique=True)
    email: Mapped[str] = mapped_column(String(255), nullable=False)
    phone: Mapped[str] = mapped_column(String(30), nullable=False)
    state: Mapped[str] = mapped_column(String(100), nullable=False)
    district: Mapped[str] = mapped_column(String(100), nullable=False)
    address: Mapped[str] = mapped_column(Text, nullable=False)
    verification_status: Mapped[str] = mapped_column(
        Enum("PENDING", "VERIFIED", "SUSPENDED", name="ngo_verification_enum"),
        nullable=False,
        default="VERIFIED",
        server_default="VERIFIED",
    )
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now(), onupdate=func.now()
    )

    accounts: Mapped[list["NgoAccount"]] = relationship(
        back_populates="ngo", cascade="all, delete-orphan"
    )
    activities: Mapped[list["Activity"]] = relationship(back_populates="ngo")


class NgoAccount(WelfareBase):
    """Authorized NGO worker account provisioned administratively."""

    __tablename__ = "ngo_accounts"

    account_id: Mapped[int] = mapped_column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    ngo_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("ngo_profiles.ngo_id", ondelete="CASCADE"), nullable=False, index=True
    )
    full_name: Mapped[str] = mapped_column(String(150), nullable=False)
    email: Mapped[str] = mapped_column(String(255), nullable=False, unique=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True, server_default="1")
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now(), onupdate=func.now()
    )

    ngo: Mapped["NgoProfile"] = relationship(back_populates="accounts")
    created_activities: Mapped[list["Activity"]] = relationship(back_populates="creator")


class GovernmentAccount(WelfareBase):
    """Authorized government monitoring official with state/district jurisdiction."""

    __tablename__ = "government_accounts"
    __table_args__ = (Index("ix_gov_jurisdiction", "assigned_state", "assigned_district"),)

    government_id: Mapped[int] = mapped_column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    full_name: Mapped[str] = mapped_column(String(150), nullable=False)
    email: Mapped[str] = mapped_column(String(255), nullable=False, unique=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    department: Mapped[str] = mapped_column(String(180), nullable=False)
    designation: Mapped[str] = mapped_column(String(150), nullable=False)
    assigned_state: Mapped[str] = mapped_column(String(100), nullable=False)
    assigned_district: Mapped[str | None] = mapped_column(String(100), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True, server_default="1")
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now(), onupdate=func.now()
    )

    verifications: Mapped[list["VerificationLog"]] = relationship(back_populates="reviewer")


class WelfareSession(WelfareBase):
    """Active/revoked JWT sessions for NGO and GOVERNMENT portal accounts."""

    __tablename__ = "welfare_sessions"
    __table_args__ = (Index("ix_welfare_sessions_ref", "role", "account_ref_id"),)

    session_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    role: Mapped[str] = mapped_column(Enum("NGO", "GOVERNMENT", name="welfare_role_enum"), nullable=False)
    account_ref_id: Mapped[int] = mapped_column(BigInteger, nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, server_default=func.now())


class Activity(WelfareBase):
    """Public welfare activity managed by NGOs and verified by government officials."""

    __tablename__ = "activities"
    __table_args__ = (
        CheckConstraint("participant_count >= 0", name="chk_activity_participants"),
        CheckConstraint("pads_distributed_planned >= 0", name="chk_activity_pads_planned"),
        Index("ix_activities_ngo_status", "ngo_id", "status"),
        Index("ix_activities_geo_date", "state", "district", "event_date"),
        Index("ix_activities_status_date", "status", "event_date"),
    )

    activity_id: Mapped[int] = mapped_column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    ngo_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("ngo_profiles.ngo_id"), nullable=False)
    created_by: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("ngo_accounts.account_id"), nullable=False
    )
    event_title: Mapped[str] = mapped_column(String(200), nullable=False)
    activity_type: Mapped[str] = mapped_column(
        Enum(*ACTIVITY_CATEGORIES, name="activity_type_enum"),
        nullable=False,
    )
    description: Mapped[str] = mapped_column(Text, nullable=False)
    event_date: Mapped[date] = mapped_column(Date, nullable=False)
    event_time: Mapped[time] = mapped_column(Time, nullable=False)
    state: Mapped[str] = mapped_column(String(100), nullable=False)
    district: Mapped[str] = mapped_column(String(100), nullable=False)
    city_or_village: Mapped[str] = mapped_column(String(150), nullable=False)
    venue: Mapped[str] = mapped_column(String(200), nullable=False)
    latitude: Mapped[Decimal | None] = mapped_column(Numeric(10, 7), nullable=True)
    longitude: Mapped[Decimal | None] = mapped_column(Numeric(10, 7), nullable=True)
    location_source: Mapped[str] = mapped_column(
        Enum("device_gps", "manual_entry", "unset", name="location_source_enum"),
        nullable=False,
        default="unset",
        server_default="unset",
    )
    gps_accuracy: Mapped[Decimal | None] = mapped_column(Numeric(8, 2), nullable=True)
    participant_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    pads_distributed_planned: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0, server_default="0"
    )
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(
        Enum("DRAFT", "PENDING", "APPROVED", "REJECTED", name="activity_status_enum"),
        nullable=False,
        default="DRAFT",
        server_default="DRAFT",
    )
    rejection_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    submitted_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now(), onupdate=func.now()
    )

    ngo: Mapped["NgoProfile"] = relationship(back_populates="activities")
    creator: Mapped["NgoAccount"] = relationship(back_populates="created_activities")
    attendance_records: Mapped[list["Attendance"]] = relationship(
        back_populates="activity", cascade="all, delete-orphan"
    )
    distribution_records: Mapped[list["DistributionRecord"]] = relationship(
        back_populates="activity", cascade="all, delete-orphan"
    )
    evidence_items: Mapped[list["Evidence"]] = relationship(
        back_populates="activity", cascade="all, delete-orphan"
    )
    verification_logs: Mapped[list["VerificationLog"]] = relationship(
        back_populates="activity", cascade="all, delete-orphan"
    )


class Attendance(WelfareBase):
    """Aggregate or consented adult attendance record (never collects minor PII)."""

    __tablename__ = "attendance"
    __table_args__ = (
        CheckConstraint("attendees_recorded >= 1", name="chk_attendance_count"),
        Index("ix_attendance_activity", "activity_id"),
    )

    attendance_id: Mapped[int] = mapped_column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    activity_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("activities.activity_id", ondelete="CASCADE"), nullable=False
    )
    attendees_recorded: Mapped[int] = mapped_column(Integer, nullable=False, default=1, server_default="1")
    is_unique_beneficiary: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True, server_default="1")
    is_minor_group: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default="0")
    participant_name: Mapped[str | None] = mapped_column(String(150), nullable=True)
    phone_number: Mapped[str | None] = mapped_column(String(30), nullable=True)
    photograph_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    consent_status: Mapped[str] = mapped_column(
        Enum("anonymous_aggregate", "consented", "not_provided", name="attendance_consent_enum"),
        nullable=False,
        default="anonymous_aggregate",
        server_default="anonymous_aggregate",
    )
    attendance_date: Mapped[date] = mapped_column(Date, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, server_default=func.now())

    activity: Mapped["Activity"] = relationship(back_populates="attendance_records")


class DistributionRecord(WelfareBase):
    """Sanitary pad distribution record linked to an activity."""

    __tablename__ = "distribution_records"
    __table_args__ = (
        CheckConstraint("pads_distributed >= 0", name="chk_dist_pads"),
        CheckConstraint("participant_count >= 0", name="chk_dist_participants"),
        Index("ix_distribution_activity", "activity_id"),
    )

    distribution_id: Mapped[int] = mapped_column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    activity_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("activities.activity_id", ondelete="CASCADE"), nullable=False
    )
    pads_distributed: Mapped[int] = mapped_column(Integer, nullable=False)
    participant_count: Mapped[int] = mapped_column(Integer, nullable=False)
    distribution_date: Mapped[date] = mapped_column(Date, nullable=False)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, server_default=func.now())

    activity: Mapped["Activity"] = relationship(back_populates="distribution_records")


class Evidence(WelfareBase):
    """Photo evidence metadata stored securely in MySQL with stripped EXIF files."""

    __tablename__ = "evidence"
    __table_args__ = (
        CheckConstraint("file_size > 0", name="chk_evidence_size"),
        Index("ix_evidence_activity", "activity_id"),
    )

    evidence_id: Mapped[int] = mapped_column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    activity_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("activities.activity_id", ondelete="CASCADE"), nullable=False
    )
    file_name: Mapped[str] = mapped_column(String(255), nullable=False)
    file_path: Mapped[str] = mapped_column(String(500), nullable=False)
    file_type: Mapped[str] = mapped_column(String(80), nullable=False)
    file_size: Mapped[int] = mapped_column(BigInteger, nullable=False)
    captured_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    uploaded_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, server_default=func.now())

    activity: Mapped["Activity"] = relationship(back_populates="evidence_items")


class VerificationLog(WelfareBase):
    """Immutable audit log of government review status transitions."""

    __tablename__ = "verification_logs"
    __table_args__ = (Index("ix_verification_activity", "activity_id", "verified_at"),)

    verification_id: Mapped[int] = mapped_column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    activity_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("activities.activity_id", ondelete="CASCADE"), nullable=False
    )
    government_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("government_accounts.government_id"), nullable=False
    )
    previous_status: Mapped[str] = mapped_column(
        Enum("DRAFT", "PENDING", "APPROVED", "REJECTED", name="prev_status_enum"),
        nullable=False,
    )
    updated_status: Mapped[str] = mapped_column(
        Enum("DRAFT", "PENDING", "APPROVED", "REJECTED", name="updated_status_enum"),
        nullable=False,
    )
    remarks: Mapped[str | None] = mapped_column(Text, nullable=True)
    verified_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, server_default=func.now())

    activity: Mapped["Activity"] = relationship(back_populates="verification_logs")
    reviewer: Mapped["GovernmentAccount"] = relationship(back_populates="verifications")


class WelfareAuditLog(WelfareBase):
    """Audit trail for NGO and Government actions."""

    __tablename__ = "welfare_audit_logs"
    __table_args__ = (Index("ix_welfare_audit_actor", "actor_role", "actor_id", "created_at"),)

    audit_id: Mapped[int] = mapped_column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    actor_role: Mapped[str] = mapped_column(
        Enum("NGO", "GOVERNMENT", "SYSTEM", name="welfare_audit_role_enum"),
        nullable=False,
    )
    actor_id: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    action: Mapped[str] = mapped_column(String(100), nullable=False)
    resource_type: Mapped[str] = mapped_column(String(80), nullable=False)
    resource_id: Mapped[str | None] = mapped_column(String(80), nullable=True)
    details: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, server_default=func.now())
