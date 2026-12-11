"""Initial schema for femsense_welfare database.

Revision ID: 0001_welfare
Revises:
Create Date: 2026-12-11
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0001_welfare"
down_revision: Union[str, Sequence[str], None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "ngo_profiles",
        sa.Column("ngo_id", sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column("ngo_name", sa.String(length=200), nullable=False),
        sa.Column("registration_number", sa.String(length=100), nullable=False),
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("phone", sa.String(length=30), nullable=False),
        sa.Column("state", sa.String(length=100), nullable=False),
        sa.Column("district", sa.String(length=100), nullable=False),
        sa.Column("address", sa.Text(), nullable=False),
        sa.Column(
            "verification_status",
            sa.Enum("PENDING", "VERIFIED", "SUSPENDED", name="ngo_verification_enum"),
            server_default="VERIFIED",
            nullable=False,
        ),
        sa.Column("created_at", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.Column(
            "updated_at",
            sa.DateTime(),
            server_default=sa.text("CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("ngo_id"),
        sa.UniqueConstraint("registration_number", name="uq_ngo_registration_number"),
        mysql_charset="utf8mb4",
        mysql_collate="utf8mb4_unicode_ci",
        mysql_engine="InnoDB",
    )
    op.create_index("ix_ngo_state_district", "ngo_profiles", ["state", "district"])

    op.create_table(
        "ngo_accounts",
        sa.Column("account_id", sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column("ngo_id", sa.BigInteger(), nullable=False),
        sa.Column("full_name", sa.String(length=150), nullable=False),
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("password_hash", sa.String(length=255), nullable=False),
        sa.Column("is_active", sa.Boolean(), server_default="1", nullable=False),
        sa.Column("created_at", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.Column(
            "updated_at",
            sa.DateTime(),
            server_default=sa.text("CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["ngo_id"], ["ngo_profiles.ngo_id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("account_id"),
        sa.UniqueConstraint("email", name="uq_ngo_accounts_email"),
        mysql_charset="utf8mb4",
        mysql_collate="utf8mb4_unicode_ci",
        mysql_engine="InnoDB",
    )
    op.create_index("ix_ngo_accounts_ngo_id", "ngo_accounts", ["ngo_id"])

    op.create_table(
        "government_accounts",
        sa.Column("government_id", sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column("full_name", sa.String(length=150), nullable=False),
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("password_hash", sa.String(length=255), nullable=False),
        sa.Column("department", sa.String(length=180), nullable=False),
        sa.Column("designation", sa.String(length=150), nullable=False),
        sa.Column("assigned_state", sa.String(length=100), nullable=False),
        sa.Column("assigned_district", sa.String(length=100), nullable=True),
        sa.Column("is_active", sa.Boolean(), server_default="1", nullable=False),
        sa.Column("created_at", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.Column(
            "updated_at",
            sa.DateTime(),
            server_default=sa.text("CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("government_id"),
        sa.UniqueConstraint("email", name="uq_government_accounts_email"),
        mysql_charset="utf8mb4",
        mysql_collate="utf8mb4_unicode_ci",
        mysql_engine="InnoDB",
    )
    op.create_index("ix_gov_jurisdiction", "government_accounts", ["assigned_state", "assigned_district"])

    op.create_table(
        "welfare_sessions",
        sa.Column("session_id", sa.String(length=36), nullable=False),
        sa.Column("role", sa.Enum("NGO", "GOVERNMENT", name="welfare_role_enum"), nullable=False),
        sa.Column("account_ref_id", sa.BigInteger(), nullable=False),
        sa.Column("expires_at", sa.DateTime(), nullable=False),
        sa.Column("revoked_at", sa.DateTime(), nullable=True),
        sa.Column("created_at", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.PrimaryKeyConstraint("session_id"),
        mysql_charset="utf8mb4",
        mysql_collate="utf8mb4_unicode_ci",
        mysql_engine="InnoDB",
    )
    op.create_index("ix_welfare_sessions_ref", "welfare_sessions", ["role", "account_ref_id"])

    op.create_table(
        "activities",
        sa.Column("activity_id", sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column("ngo_id", sa.BigInteger(), nullable=False),
        sa.Column("created_by", sa.BigInteger(), nullable=False),
        sa.Column("event_title", sa.String(length=200), nullable=False),
        sa.Column(
            "activity_type",
            sa.Enum(
                "Menstrual awareness session",
                "Sanitary pad distribution",
                "Hygiene awareness workshop",
                "Community outreach programme",
                "School awareness programme",
                name="activity_type_enum",
            ),
            nullable=False,
        ),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("event_date", sa.Date(), nullable=False),
        sa.Column("event_time", sa.Time(), nullable=False),
        sa.Column("state", sa.String(length=100), nullable=False),
        sa.Column("district", sa.String(length=100), nullable=False),
        sa.Column("city_or_village", sa.String(length=150), nullable=False),
        sa.Column("venue", sa.String(length=200), nullable=False),
        sa.Column("latitude", sa.Numeric(precision=10, scale=7), nullable=True),
        sa.Column("longitude", sa.Numeric(precision=10, scale=7), nullable=True),
        sa.Column(
            "location_source",
            sa.Enum("device_gps", "manual_entry", "unset", name="location_source_enum"),
            server_default="unset",
            nullable=False,
        ),
        sa.Column("gps_accuracy", sa.Numeric(precision=8, scale=2), nullable=True),
        sa.Column("participant_count", sa.Integer(), server_default="0", nullable=False),
        sa.Column("pads_distributed_planned", sa.Integer(), server_default="0", nullable=False),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column(
            "status",
            sa.Enum("DRAFT", "PENDING", "APPROVED", "REJECTED", name="activity_status_enum"),
            server_default="DRAFT",
            nullable=False,
        ),
        sa.Column("rejection_reason", sa.Text(), nullable=True),
        sa.Column("submitted_at", sa.DateTime(), nullable=True),
        sa.Column("created_at", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.Column(
            "updated_at",
            sa.DateTime(),
            server_default=sa.text("CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.CheckConstraint("participant_count >= 0", name="chk_activity_participants"),
        sa.CheckConstraint("pads_distributed_planned >= 0", name="chk_activity_pads_planned"),
        sa.ForeignKeyConstraint(["created_by"], ["ngo_accounts.account_id"]),
        sa.ForeignKeyConstraint(["ngo_id"], ["ngo_profiles.ngo_id"]),
        sa.PrimaryKeyConstraint("activity_id"),
        mysql_charset="utf8mb4",
        mysql_collate="utf8mb4_unicode_ci",
        mysql_engine="InnoDB",
    )
    op.create_index("ix_activities_ngo_status", "activities", ["ngo_id", "status"])
    op.create_index("ix_activities_geo_date", "activities", ["state", "district", "event_date"])
    op.create_index("ix_activities_status_date", "activities", ["status", "event_date"])

    op.create_table(
        "attendance",
        sa.Column("attendance_id", sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column("activity_id", sa.BigInteger(), nullable=False),
        sa.Column("attendees_recorded", sa.Integer(), server_default="1", nullable=False),
        sa.Column("is_unique_beneficiary", sa.Boolean(), server_default="1", nullable=False),
        sa.Column("is_minor_group", sa.Boolean(), server_default="0", nullable=False),
        sa.Column("participant_name", sa.String(length=150), nullable=True),
        sa.Column("phone_number", sa.String(length=30), nullable=True),
        sa.Column("photograph_url", sa.String(length=500), nullable=True),
        sa.Column(
            "consent_status",
            sa.Enum("anonymous_aggregate", "consented", "not_provided", name="attendance_consent_enum"),
            server_default="anonymous_aggregate",
            nullable=False,
        ),
        sa.Column("attendance_date", sa.Date(), nullable=False),
        sa.Column("created_at", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.CheckConstraint("attendees_recorded >= 1", name="chk_attendance_count"),
        sa.ForeignKeyConstraint(["activity_id"], ["activities.activity_id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("attendance_id"),
        mysql_charset="utf8mb4",
        mysql_collate="utf8mb4_unicode_ci",
        mysql_engine="InnoDB",
    )
    op.create_index("ix_attendance_activity", "attendance", ["activity_id"])

    op.create_table(
        "distribution_records",
        sa.Column("distribution_id", sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column("activity_id", sa.BigInteger(), nullable=False),
        sa.Column("pads_distributed", sa.Integer(), nullable=False),
        sa.Column("participant_count", sa.Integer(), nullable=False),
        sa.Column("distribution_date", sa.Date(), nullable=False),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.CheckConstraint("pads_distributed >= 0", name="chk_dist_pads"),
        sa.CheckConstraint("participant_count >= 0", name="chk_dist_participants"),
        sa.ForeignKeyConstraint(["activity_id"], ["activities.activity_id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("distribution_id"),
        mysql_charset="utf8mb4",
        mysql_collate="utf8mb4_unicode_ci",
        mysql_engine="InnoDB",
    )
    op.create_index("ix_distribution_activity", "distribution_records", ["activity_id"])

    op.create_table(
        "evidence",
        sa.Column("evidence_id", sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column("activity_id", sa.BigInteger(), nullable=False),
        sa.Column("file_name", sa.String(length=255), nullable=False),
        sa.Column("file_path", sa.String(length=500), nullable=False),
        sa.Column("file_type", sa.String(length=80), nullable=False),
        sa.Column("file_size", sa.BigInteger(), nullable=False),
        sa.Column("captured_at", sa.DateTime(), nullable=True),
        sa.Column("uploaded_at", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.CheckConstraint("file_size > 0", name="chk_evidence_size"),
        sa.ForeignKeyConstraint(["activity_id"], ["activities.activity_id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("evidence_id"),
        mysql_charset="utf8mb4",
        mysql_collate="utf8mb4_unicode_ci",
        mysql_engine="InnoDB",
    )
    op.create_index("ix_evidence_activity", "evidence", ["activity_id"])

    op.create_table(
        "verification_logs",
        sa.Column("verification_id", sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column("activity_id", sa.BigInteger(), nullable=False),
        sa.Column("government_id", sa.BigInteger(), nullable=False),
        sa.Column(
            "previous_status",
            sa.Enum("DRAFT", "PENDING", "APPROVED", "REJECTED", name="prev_status_enum"),
            nullable=False,
        ),
        sa.Column(
            "updated_status",
            sa.Enum("DRAFT", "PENDING", "APPROVED", "REJECTED", name="updated_status_enum"),
            nullable=False,
        ),
        sa.Column("remarks", sa.Text(), nullable=True),
        sa.Column("verified_at", sa.DateTime(), server_default=sa.text("CURRENT_TIMESTAMP"), nullable=False),
        sa.ForeignKeyConstraint(["activity_id"], ["activities.activity_id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["government_id"], ["government_accounts.government_id"]),
        sa.PrimaryKeyConstraint("verification_id"),
        mysql_charset="utf8mb4",
        mysql_collate="utf8mb4_unicode_ci",
        mysql_engine="InnoDB",
    )
    op.create_index("ix_verification_activity", "verification_logs", ["activity_id", "verified_at"])

    op.create_table(
        "welfare_audit_logs",
        sa.Column("audit_id", sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column(
            "actor_role",
            sa.Enum("NGO", "GOVERNMENT", "SYSTEM", name="welfare_audit_role_enum"),
            nullable=False,
        ),
        sa.Column("actor_id", sa.BigInteger(), nullable=True),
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
    op.create_index("ix_welfare_audit_actor", "welfare_audit_logs", ["actor_role", "actor_id", "created_at"])


def downgrade() -> None:
    op.drop_index("ix_welfare_audit_actor", table_name="welfare_audit_logs")
    op.drop_table("welfare_audit_logs")
    op.drop_index("ix_verification_activity", table_name="verification_logs")
    op.drop_table("verification_logs")
    op.drop_index("ix_evidence_activity", table_name="evidence")
    op.drop_table("evidence")
    op.drop_index("ix_distribution_activity", table_name="distribution_records")
    op.drop_table("distribution_records")
    op.drop_index("ix_attendance_activity", table_name="attendance")
    op.drop_table("attendance")
    op.drop_index("ix_activities_status_date", table_name="activities")
    op.drop_index("ix_activities_geo_date", table_name="activities")
    op.drop_index("ix_activities_ngo_status", table_name="activities")
    op.drop_table("activities")
    op.drop_index("ix_welfare_sessions_ref", table_name="welfare_sessions")
    op.drop_table("welfare_sessions")
    op.drop_index("ix_gov_jurisdiction", table_name="government_accounts")
    op.drop_table("government_accounts")
    op.drop_index("ix_ngo_accounts_ngo_id", table_name="ngo_accounts")
    op.drop_table("ngo_accounts")
    op.drop_index("ix_ngo_state_district", table_name="ngo_profiles")
    op.drop_table("ngo_profiles")
