"""Separate audit logging helpers for femsense_health and femsense_welfare."""

from sqlalchemy.orm import Session

from app.models.health_models import HealthAuditLog
from app.models.welfare_models import WelfareAuditLog


def log_health_event(
    db: Session,
    *,
    user_id: int | None,
    action: str,
    resource_type: str,
    resource_id: str | None = None,
    details: str | None = None,
) -> None:
    """Persist non-sensitive audit entry in femsense_health (never logs raw medical prompts)."""
    entry = HealthAuditLog(
        user_id=user_id,
        action=action,
        resource_type=resource_type,
        resource_id=resource_id,
        details=details,
    )
    db.add(entry)


def log_welfare_event(
    db: Session,
    *,
    actor_role: str,
    actor_id: int | None,
    action: str,
    resource_type: str,
    resource_id: str | None = None,
    details: str | None = None,
) -> None:
    """Persist audit entry in femsense_welfare."""
    entry = WelfareAuditLog(
        actor_role=actor_role,
        actor_id=actor_id,
        action=action,
        resource_type=resource_type,
        resource_id=resource_id,
        details=details,
    )
    db.add(entry)
