"""SQLAlchemy 2.x ORM models for Database A: femsense_health."""

from datetime import date, datetime
from decimal import Decimal
from typing import Any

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
    JSON,
    Numeric,
    String,
    Text,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import HealthBase


class User(HealthBase):
    """Registered ordinary user in the User Health Portal."""

    __tablename__ = "users"

    user_id: Mapped[int] = mapped_column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    full_name: Mapped[str] = mapped_column(String(150), nullable=False)
    email: Mapped[str] = mapped_column(String(255), nullable=False, unique=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True, server_default="1")
    is_synthetic_demo: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default="0")
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now(), onupdate=func.now()
    )

    sessions: Mapped[list["HealthSession"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    profile: Mapped["HealthProfile | None"] = relationship(
        back_populates="user", uselist=False, cascade="all, delete-orphan"
    )
    cycles: Mapped[list["MenstrualCycle"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    symptoms: Mapped[list["SymptomLog"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    assessments: Mapped[list["HealthAssessment"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    consents: Mapped[list["ConsentRecord"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )


class HealthSession(HealthBase):
    """Active/revoked JWT sessions for ordinary users."""

    __tablename__ = "health_sessions"

    session_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    user_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.user_id", ondelete="CASCADE"), nullable=False, index=True
    )
    expires_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, server_default=func.now())

    user: Mapped["User"] = relationship(back_populates="sessions")


class HealthProfile(HealthBase):
    """Personal menstrual health profile strictly isolated inside femsense_health."""

    __tablename__ = "health_profiles"
    __table_args__ = (
        CheckConstraint("age BETWEEN 12 AND 48", name="chk_profile_age"),
        CheckConstraint("height_cm BETWEEN 100.00 AND 230.00", name="chk_profile_height"),
        CheckConstraint("weight_kg BETWEEN 25.00 AND 250.00", name="chk_profile_weight"),
        CheckConstraint(
            "age_at_first_menstruation IS NULL OR age_at_first_menstruation BETWEEN 7 AND 25",
            name="chk_profile_menarche",
        ),
    )

    profile_id: Mapped[int] = mapped_column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.user_id", ondelete="CASCADE"), nullable=False, unique=True
    )
    age: Mapped[int] = mapped_column(Integer, nullable=False)
    height_cm: Mapped[Decimal] = mapped_column(Numeric(5, 2), nullable=False)
    weight_kg: Mapped[Decimal] = mapped_column(Numeric(5, 2), nullable=False)
    bmi: Mapped[Decimal] = mapped_column(Numeric(5, 2), nullable=False)
    blood_group: Mapped[str | None] = mapped_column(String(10), nullable=True)
    age_at_first_menstruation: Mapped[int | None] = mapped_column(Integer, nullable=True)
    medical_history: Mapped[str | None] = mapped_column(Text, nullable=True)
    previously_diagnosed_conditions: Mapped[str | None] = mapped_column(Text, nullable=True)
    hormonal_medication: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default="0")
    pregnancy_possibility: Mapped[str] = mapped_column(
        Enum("no", "yes", "unsure", name="pregnancy_possibility_enum"),
        nullable=False,
        default="no",
        server_default="no",
    )
    is_synthetic_adolescent_case: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default="0"
    )
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now(), onupdate=func.now()
    )

    user: Mapped["User"] = relationship(back_populates="profile")


class MenstrualCycle(HealthBase):
    """Menstrual cycle log with backend-derived cycle length & bleeding duration."""

    __tablename__ = "menstrual_cycles"
    __table_args__ = (
        CheckConstraint("pain_severity BETWEEN 0 AND 10", name="chk_cycle_pain"),
        CheckConstraint(
            "period_end_date IS NULL OR period_end_date >= period_start_date",
            name="chk_cycle_dates",
        ),
        Index("ix_cycles_user_start", "user_id", "period_start_date"),
    )

    cycle_id: Mapped[int] = mapped_column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.user_id", ondelete="CASCADE"), nullable=False
    )
    period_start_date: Mapped[date] = mapped_column(Date, nullable=False)
    period_end_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    cycle_length_days: Mapped[int | None] = mapped_column(Integer, nullable=True)
    bleeding_duration_days: Mapped[int | None] = mapped_column(Integer, nullable=True)
    flow_intensity: Mapped[str] = mapped_column(
        Enum("Light", "Moderate", "Heavy", name="flow_intensity_enum"),
        nullable=False,
    )
    pain_severity: Mapped[int] = mapped_column(Integer, nullable=False)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now(), onupdate=func.now()
    )

    user: Mapped["User"] = relationship(back_populates="cycles")


class SymptomLog(HealthBase):
    """Symptom entry supporting present, absent, and unknown states."""

    __tablename__ = "symptom_logs"
    __table_args__ = (Index("ix_symptoms_user_date", "user_id", "recorded_date"),)

    symptom_id: Mapped[int] = mapped_column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.user_id", ondelete="CASCADE"), nullable=False
    )
    symptom_name: Mapped[str] = mapped_column(String(120), nullable=False)
    symptom_status: Mapped[str] = mapped_column(
        Enum("present", "absent", "unknown", name="symptom_status_enum"),
        nullable=False,
    )
    severity: Mapped[str] = mapped_column(
        Enum("none", "mild", "moderate", "severe", name="symptom_severity_enum"),
        nullable=False,
        default="mild",
        server_default="mild",
    )
    duration: Mapped[str | None] = mapped_column(String(80), nullable=True)
    recorded_date: Mapped[date] = mapped_column(Date, nullable=False)
    clinical_context: Mapped[dict[str, Any] | None] = mapped_column(JSON, nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, server_default=func.now(), onupdate=func.now()
    )

    user: Mapped["User"] = relationship(back_populates="symptoms")


class HealthAssessment(HealthBase):
    """Persisted evidence-grounded LLM + RAG screening assessment."""

    __tablename__ = "health_assessments"
    __table_args__ = (Index("ix_assessments_user_created", "user_id", "created_at"),)

    assessment_id: Mapped[int] = mapped_column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.user_id", ondelete="CASCADE"), nullable=False
    )
    assessment_status: Mapped[str] = mapped_column(String(40), nullable=False)
    overall_concern: Mapped[str] = mapped_column(String(50), nullable=False)
    summary: Mapped[str] = mapped_column(Text, nullable=False)
    possible_conditions: Mapped[list[dict[str, Any]]] = mapped_column(JSON, nullable=False)
    supporting_symptoms: Mapped[list[str]] = mapped_column(JSON, nullable=False)
    missing_information: Mapped[list[str]] = mapped_column(JSON, nullable=False)
    warning_signs: Mapped[list[str]] = mapped_column(JSON, nullable=False)
    medical_sources: Mapped[list[dict[str, Any]]] = mapped_column(JSON, nullable=False)
    next_step: Mapped[str] = mapped_column(Text, nullable=False)
    disclaimer: Mapped[str] = mapped_column(Text, nullable=False)
    llm_provider: Mapped[str] = mapped_column(String(50), nullable=False)
    llm_model: Mapped[str] = mapped_column(String(100), nullable=False)
    knowledge_base_version: Mapped[str] = mapped_column(String(60), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, server_default=func.now())

    user: Mapped["User"] = relationship(back_populates="assessments")


class ConsentRecord(HealthBase):
    """Explicit informed consent records for personal data & external LLM processing."""

    __tablename__ = "consent_records"
    __table_args__ = (Index("ix_consent_user_type", "user_id", "consent_type"),)

    consent_id: Mapped[int] = mapped_column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.user_id", ondelete="CASCADE"), nullable=False
    )
    consent_type: Mapped[str] = mapped_column(String(80), nullable=False)
    consent_status: Mapped[str] = mapped_column(
        Enum("granted", "revoked", name="consent_status_enum"),
        nullable=False,
    )
    consent_version: Mapped[str] = mapped_column(String(40), nullable=False)
    granted_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, server_default=func.now())
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    user: Mapped["User"] = relationship(back_populates="consents")


class HealthAuditLog(HealthBase):
    """Non-sensitive audit log for security and consent events."""

    __tablename__ = "health_audit_logs"
    __table_args__ = (Index("ix_health_audit_user", "user_id", "created_at"),)

    audit_id: Mapped[int] = mapped_column(BigInteger().with_variant(Integer, "sqlite"), primary_key=True, autoincrement=True)
    user_id: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    action: Mapped[str] = mapped_column(String(100), nullable=False)
    resource_type: Mapped[str] = mapped_column(String(80), nullable=False)
    resource_id: Mapped[str | None] = mapped_column(String(80), nullable=True)
    details: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, server_default=func.now())
