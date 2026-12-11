"""Authentication, registration, and session management across isolated databases."""

from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.health_models import ConsentRecord, HealthSession, User
from app.models.welfare_models import GovernmentAccount, NgoAccount, NgoProfile, WelfareSession
from app.schemas.auth import AuthenticatedActor, LoginRequest, RegisterRequest
from app.services.audit_service import log_health_event, log_welfare_event
from app.utils.security import create_access_token, hash_password, verify_password


ROLE_REDIRECTS = {
    "USER": "/user",
    "NGO": "/ngo",
    "GOVERNMENT": "/government",
}


def register_ordinary_user(health_db: Session, payload: RegisterRequest) -> tuple[AuthenticatedActor, str]:
    """Create a public ordinary USER account in femsense_health only."""
    if payload.password != payload.confirm_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password and confirmation password do not match.",
        )

    normalized_email = payload.email.strip().lower()
    existing = health_db.scalar(select(User).where(User.email == normalized_email))
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email address already exists.",
        )

    user = User(
        full_name=payload.full_name,
        email=normalized_email,
        password_hash=hash_password(payload.password),
        is_active=True,
    )
    health_db.add(user)
    health_db.flush()

    consent = ConsentRecord(
        user_id=user.user_id,
        consent_type="health_data_storage",
        consent_status="granted",
        consent_version="1.0",
    )
    health_db.add(consent)

    token, jti, expires_at = create_access_token(subject_id=user.user_id, role="USER")
    health_db.add(
        HealthSession(
            session_id=jti,
            user_id=user.user_id,
            expires_at=expires_at,
        )
    )
    log_health_event(
        health_db,
        user_id=user.user_id,
        action="USER_REGISTERED",
        resource_type="user",
        resource_id=str(user.user_id),
        details="Public registration completed",
    )
    health_db.commit()
    health_db.refresh(user)

    actor = AuthenticatedActor(
        id=user.user_id,
        full_name=user.full_name,
        email=user.email,
        role="USER",
        redirect_path=ROLE_REDIRECTS["USER"],
    )
    return actor, token


def authenticate_actor(
    health_db: Session,
    welfare_db: Session,
    payload: LoginRequest,
) -> tuple[AuthenticatedActor, str]:
    """Authenticate an actor from the proper isolated database based on role/account."""
    email = payload.email.strip().lower()
    portal = payload.portal

    if portal in (None, "USER"):
        user = health_db.scalar(select(User).where(User.email == email))
        if user is not None:
            if not user.is_active:
                raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is deactivated.")
            if not verify_password(payload.password, user.password_hash):
                log_health_event(
                    health_db,
                    user_id=user.user_id,
                    action="LOGIN_FAILED",
                    resource_type="auth",
                    details="Invalid credentials",
                )
                health_db.commit()
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Invalid email or password.",
                )
            token, jti, expires_at = create_access_token(subject_id=user.user_id, role="USER")
            health_db.add(HealthSession(session_id=jti, user_id=user.user_id, expires_at=expires_at))
            log_health_event(
                health_db,
                user_id=user.user_id,
                action="USER_LOGIN",
                resource_type="auth",
                resource_id=jti,
            )
            health_db.commit()
            return (
                AuthenticatedActor(
                    id=user.user_id,
                    full_name=user.full_name,
                    email=user.email,
                    role="USER",
                    redirect_path=ROLE_REDIRECTS["USER"],
                ),
                token,
            )

    if portal in (None, "NGO"):
        ngo_account = welfare_db.scalar(select(NgoAccount).where(NgoAccount.email == email))
        if ngo_account is not None:
            if not ngo_account.is_active:
                raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="NGO account is inactive.")
            ngo_profile = welfare_db.get(NgoProfile, ngo_account.ngo_id)
            if ngo_profile is None or ngo_profile.verification_status == "SUSPENDED":
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="NGO organization is suspended or unavailable.",
                )
            if not verify_password(payload.password, ngo_account.password_hash):
                log_welfare_event(
                    welfare_db,
                    actor_role="NGO",
                    actor_id=ngo_account.account_id,
                    action="LOGIN_FAILED",
                    resource_type="auth",
                )
                welfare_db.commit()
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Invalid email or password.",
                )
            token, jti, expires_at = create_access_token(subject_id=ngo_account.account_id, role="NGO")
            welfare_db.add(
                WelfareSession(
                    session_id=jti,
                    role="NGO",
                    account_ref_id=ngo_account.account_id,
                    expires_at=expires_at,
                )
            )
            log_welfare_event(
                welfare_db,
                actor_role="NGO",
                actor_id=ngo_account.account_id,
                action="NGO_LOGIN",
                resource_type="auth",
                resource_id=jti,
            )
            welfare_db.commit()
            return (
                AuthenticatedActor(
                    id=ngo_account.account_id,
                    full_name=ngo_account.full_name,
                    email=ngo_account.email,
                    role="NGO",
                    redirect_path=ROLE_REDIRECTS["NGO"],
                    ngo_id=ngo_profile.ngo_id,
                    ngo_name=ngo_profile.ngo_name,
                ),
                token,
            )

    if portal in (None, "GOVERNMENT"):
        gov_account = welfare_db.scalar(select(GovernmentAccount).where(GovernmentAccount.email == email))
        if gov_account is not None:
            if not gov_account.is_active:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Government official account is inactive.",
                )
            if not verify_password(payload.password, gov_account.password_hash):
                log_welfare_event(
                    welfare_db,
                    actor_role="GOVERNMENT",
                    actor_id=gov_account.government_id,
                    action="LOGIN_FAILED",
                    resource_type="auth",
                )
                welfare_db.commit()
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Invalid email or password.",
                )
            token, jti, expires_at = create_access_token(
                subject_id=gov_account.government_id,
                role="GOVERNMENT",
            )
            welfare_db.add(
                WelfareSession(
                    session_id=jti,
                    role="GOVERNMENT",
                    account_ref_id=gov_account.government_id,
                    expires_at=expires_at,
                )
            )
            log_welfare_event(
                welfare_db,
                actor_role="GOVERNMENT",
                actor_id=gov_account.government_id,
                action="GOVERNMENT_LOGIN",
                resource_type="auth",
                resource_id=jti,
            )
            welfare_db.commit()
            return (
                AuthenticatedActor(
                    id=gov_account.government_id,
                    full_name=gov_account.full_name,
                    email=gov_account.email,
                    role="GOVERNMENT",
                    redirect_path=ROLE_REDIRECTS["GOVERNMENT"],
                    department=gov_account.department,
                    designation=gov_account.designation,
                    assigned_state=gov_account.assigned_state,
                    assigned_district=gov_account.assigned_district,
                ),
                token,
            )

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid email or password.",
    )


def revoke_session(
    *,
    role: str,
    jti: str,
    health_db: Session,
    welfare_db: Session,
) -> None:
    """Revoke active session token in the appropriate isolated database."""
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    if role == "USER":
        session = health_db.get(HealthSession, jti)
        if session and session.revoked_at is None:
            session.revoked_at = now
            log_health_event(
                health_db,
                user_id=session.user_id,
                action="USER_LOGOUT",
                resource_type="auth",
                resource_id=jti,
            )
            health_db.commit()
    elif role in ("NGO", "GOVERNMENT"):
        session = welfare_db.get(WelfareSession, jti)
        if session and session.revoked_at is None:
            session.revoked_at = now
            log_welfare_event(
                welfare_db,
                actor_role=role,
                actor_id=session.account_ref_id,
                action=f"{role}_LOGOUT",
                resource_type="auth",
                resource_id=jti,
            )
            welfare_db.commit()
