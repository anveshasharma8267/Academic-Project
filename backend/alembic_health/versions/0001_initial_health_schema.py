"""Initial schema for femsense_health database.

Revision ID: 0001_health
Revises:
Create Date: 2026-12-11
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0001_health"
down_revision: Union[str, Sequence[str], None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("user_id", sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column("full_name", sa.String(length=150), nullable=False),
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("password_hash", sa.String(length=255), nullable=False),
        sa.Column("is_active", sa.Boolean(), server_default="1", nullable=False),
        sa.Column("is_synthetic_demo", sa.Boolean(), server_default="0", nullable=False),
        sa.Column("created_at", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.Column(
            "updated_at",
            sa.DateTime(),
            server_default=sa.text("CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("user_id"),
        sa.UniqueConstraint("email", name="uq_users_email"),
        mysql_charset="utf8mb4",
        mysql_collate="utf8mb4_unicode_ci",
        mysql_engine="InnoDB",
    )

    op.create_table(
        "health_sessions",
        sa.Column("session_id", sa.String(length=36), nullable=False),
        sa.Column("user_id", sa.BigInteger(), nullable=False),
        sa.Column("expires_at", sa.DateTime(), nullable=False),
        sa.Column("revoked_at", sa.DateTime(), nullable=True),
        sa.Column("created_at", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.user_id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("session_id"),
        mysql_charset="utf8mb4",
        mysql_collate="utf8mb4_unicode_ci",
        mysql_engine="InnoDB",
    )
    op.create_index("ix_health_sessions_user_id", "health_sessions", ["user_id"])

    op.create_table(
        "health_profiles",
        sa.Column("profile_id", sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column("user_id", sa.BigInteger(), nullable=False),
        sa.Column("age", sa.Integer(), nullable=False),
        sa.Column("height_cm", sa.Numeric(precision=5, scale=2), nullable=False),
        sa.Column("weight_kg", sa.Numeric(precision=5, scale=2), nullable=False),
        sa.Column("bmi", sa.Numeric(precision=5, scale=2), nullable=False),
        sa.Column("blood_group", sa.String(length=10), nullable=True),
        sa.Column("age_at_first_menstruation", sa.Integer(), nullable=True),
        sa.Column("medical_history", sa.Text(), nullable=True),
        sa.Column("previously_diagnosed_conditions", sa.Text(), nullable=True),
        sa.Column("hormonal_medication", sa.Boolean(), server_default="0", nullable=False),
        sa.Column(
            "pregnancy_possibility",
            sa.Enum("no", "yes", "unsure", name="pregnancy_possibility_enum"),
            server_default="no",
            nullable=False,
        ),
        sa.Column("is_synthetic_adolescent_case", sa.Boolean(), server_default="0", nullable=False),
        sa.Column("created_at", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.Column(
            "updated_at",
            sa.DateTime(),
            server_default=sa.text("CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.CheckConstraint("age BETWEEN 12 AND 48", name="chk_profile_age"),
        sa.CheckConstraint("height_cm BETWEEN 100.00 AND 230.00", name="chk_profile_height"),
        sa.CheckConstraint("weight_kg BETWEEN 25.00 AND 250.00", name="chk_profile_weight"),
        sa.CheckConstraint(
            "age_at_first_menstruation IS NULL OR age_at_first_menstruation BETWEEN 7 AND 25",
            name="chk_profile_menarche",
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.user_id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("profile_id"),
        sa.UniqueConstraint("user_id", name="uq_health_profiles_user_id"),
        mysql_charset="utf8mb4",
        mysql_collate="utf8mb4_unicode_ci",
        mysql_engine="InnoDB",
    )

    op.create_table(
        "menstrual_cycles",
        sa.Column("cycle_id", sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column("user_id", sa.BigInteger(), nullable=False),
        sa.Column("period_start_date", sa.Date(), nullable=False),
        sa.Column("period_end_date", sa.Date(), nullable=True),
        sa.Column("cycle_length_days", sa.Integer(), nullable=True),
        sa.Column("bleeding_duration_days", sa.Integer(), nullable=True),
        sa.Column(
            "flow_intensity",
            sa.Enum("Light", "Moderate", "Heavy", name="flow_intensity_enum"),
            nullable=False,
        ),
        sa.Column("pain_severity", sa.Integer(), nullable=False),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.Column(
            "updated_at",
            sa.DateTime(),
            server_default=sa.text("CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.CheckConstraint("pain_severity BETWEEN 0 AND 10", name="chk_cycle_pain"),
        sa.CheckConstraint(
            "period_end_date IS NULL OR period_end_date >= period_start_date",
            name="chk_cycle_dates",
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.user_id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("cycle_id"),
        mysql_charset="utf8mb4",
        mysql_collate="utf8mb4_unicode_ci",
        mysql_engine="InnoDB",
    )
    op.create_index("ix_cycles_user_start", "menstrual_cycles", ["user_id", "period_start_date"])

    op.create_table(
        "symptom_logs",
        sa.Column("symptom_id", sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column("user_id", sa.BigInteger(), nullable=False),
        sa.Column("symptom_name", sa.String(length=120), nullable=False),
        sa.Column(
            "symptom_status",
            sa.Enum("present", "absent", "unknown", name="symptom_status_enum"),
            nullable=False,
        ),
        sa.Column(
            "severity",
            sa.Enum("none", "mild", "moderate", "severe", name="symptom_severity_enum"),
            server_default="mild",
            nullable=False,
        ),
        sa.Column("duration", sa.String(length=80), nullable=True),
        sa.Column("recorded_date", sa.Date(), nullable=False),
        sa.Column("clinical_context", sa.JSON(), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.Column(
            "updated_at",
            sa.DateTime(),
            server_default=sa.text("CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.user_id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("symptom_id"),
        mysql_charset="utf8mb4",
        mysql_collate="utf8mb4_unicode_ci",
        mysql_engine="InnoDB",
    )
    op.create_index("ix_symptoms_user_date", "symptom_logs", ["user_id", "recorded_date"])

    op.create_table(
        "health_assessments",
        sa.Column("assessment_id", sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column("user_id", sa.BigInteger(), nullable=False),
        sa.Column("assessment_status", sa.String(length=40), nullable=False),
        sa.Column("overall_concern", sa.String(length=50), nullable=False),
        sa.Column("summary", sa.Text(), nullable=False),
        sa.Column("possible_conditions", sa.JSON(), nullable=False),
        sa.Column("supporting_symptoms", sa.JSON(), nullable=False),
        sa.Column("missing_information", sa.JSON(), nullable=False),
        sa.Column("warning_signs", sa.JSON(), nullable=False),
        sa.Column("medical_sources", sa.JSON(), nullable=False),
        sa.Column("next_step", sa.Text(), nullable=False),
        sa.Column("disclaimer", sa.Text(), nullable=False),
        sa.Column("llm_provider", sa.String(length=50), nullable=False),
        sa.Column("llm_model", sa.String(length=100), nullable=False),
        sa.Column("knowledge_base_version", sa.String(length=60), nullable=False),
        sa.Column("created_at", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.user_id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("assessment_id"),
        mysql_charset="utf8mb4",
        mysql_collate="utf8mb4_unicode_ci",
        mysql_engine="InnoDB",
    )
    op.create_index("ix_assessments_user_created", "health_assessments", ["user_id", "created_at"])

    op.create_table(
        "consent_records",
        sa.Column("consent_id", sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column("user_id", sa.BigInteger(), nullable=False),
        sa.Column("consent_type", sa.String(length=80), nullable=False),
        sa.Column(
            "consent_status",
            sa.Enum("granted", "revoked", name="consent_status_enum"),
            nullable=False,
        ),
        sa.Column("consent_version", sa.String(length=40), nullable=False),
        sa.Column("granted_at", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.Column("revoked_at", sa.DateTime(), nullable=True),
        sa.ForeignKeyConstraint(["user_id"], ["users.user_id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("consent_id"),
        mysql_charset="utf8mb4",
        mysql_collate="utf8mb4_unicode_ci",
        mysql_engine="InnoDB",
    )
    op.create_index("ix_consent_user_type", "consent_records", ["user_id", "consent_type"])

    op.create_table(
        "health_audit_logs",
        sa.Column("audit_id", sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column("user_id", sa.BigInteger(), nullable=True),
        sa.Column("action", sa.String(length=100), nullable=False),
        sa.Column("resource_type", sa.String(length=80), nullable=False),
        sa.Column("resource_id", sa.String(length=80), nullable=True),
        sa.Column("details", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.PrimaryKeyConstraint("audit_id"),
        mysql_charset="utf8mb4",
        mysql_collate="utf8mb4_unicode_ci",
        mysql_engine="InnoDB",
    )
    op.create_index("ix_health_audit_user", "health_audit_logs", ["user_id", "created_at"])


def downgrade() -> None:
    op.drop_index("ix_health_audit_user", table_name="health_audit_logs")
    op.drop_table("health_audit_logs")
    op.drop_index("ix_consent_user_type", table_name="consent_records")
    op.drop_table("consent_records")
    op.drop_index("ix_assessments_user_created", table_name="health_assessments")
    op.drop_table("health_assessments")
    op.drop_index("ix_symptoms_user_date", table_name="symptom_logs")
    op.drop_table("symptom_logs")
    op.drop_index("ix_cycles_user_start", table_name="menstrual_cycles")
    op.drop_table("menstrual_cycles")
    op.drop_table("health_profiles")
    op.drop_index("ix_health_sessions_user_id", table_name="health_sessions")
    op.drop_table("health_sessions")
    op.drop_table("users")
