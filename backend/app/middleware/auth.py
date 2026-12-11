"""Authentication and strict role-based authorization dependencies."""

from dataclasses import dataclass
from datetime import datetime, timezone

from fastapi import Depends, HTTPException, Request, status
import jwt
from sqlalchemy.orm import Session

from app.database import get_health_db, get_welfare_db
from app.models.health_models import HealthSession, User
from app.models.welfare_models import GovernmentAccount, NgoAccount, NgoProfile, WelfareSession
from app.schemas.auth import AuthenticatedActor
from app.utils.security import ACCESS_COOKIE_NAME, decode_access_token


@dataclass(frozen=True)
class AuthContext:
    """Verified actor identity and token session ID."""

    actor: AuthenticatedActor
    jti: str


def _extract_token(request: Request) -> str:
    cookie_token = request.cookies.get(ACCESS_COOKIE_NAME)
    if cookie_token:
        return cookie_token
    auth_header = request.headers.get("Authorization", "")
    if auth_header.lower().startswith("bearer "):
        token = auth_header[7:].strip()
        if token:
            return token
    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Authentication required.",
    )


def get_current_auth_context(
    request: Request,
    health_db: Session = Depends(get_health_db),
    welfare_db: Session = Depends(get_welfare_db),
) -> AuthContext:
    """Decode JWT, verify unrevoked session, and hydrate actor from isolated DB."""
    token = _extract_token(request)
    try:
        payload = decode_access_token(token)
        subject_id = int(payload["sub"])
        role = str(payload["role"])
        jti = str(payload["jti"])
    except (jwt.ExpiredSignatureError, jwt.InvalidTokenError, KeyError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session is invalid or has expired.",
        ) from exc

    now = datetime.now(timezone.utc).replace(tzinfo=None)

    if role == "USER":
        session = health_db.get(HealthSession, jti)
        if session is None or session.revoked_at is not None or session.expires_at < now:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session revoked or expired.")
        user = health_db.get(User, subject_id)
        if user is None or not user.is_active:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User account unavailable.")
        return AuthContext(
            jti=jti,
            actor=AuthenticatedActor(
                id=user.user_id,
                full_name=user.full_name,
                email=user.email,
                role="USER",
                redirect_path="/user",
            ),
        )

    if role == "NGO":
        session = welfare_db.get(WelfareSession, jti)
        if (
            session is None
            or session.role != "NGO"
            or session.revoked_at is not None
            or session.expires_at < now
        ):
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session revoked or expired.")
        account = welfare_db.get(NgoAccount, subject_id)
        if account is None or not account.is_active:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="NGO account unavailable.")
        ngo = welfare_db.get(NgoProfile, account.ngo_id)
        if ngo is None or ngo.verification_status == "SUSPENDED":
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="NGO organization is suspended.")
        return AuthContext(
            jti=jti,
            actor=AuthenticatedActor(
                id=account.account_id,
                full_name=account.full_name,
                email=account.email,
                role="NGO",
                redirect_path="/ngo",
                ngo_id=ngo.ngo_id,
                ngo_name=ngo.ngo_name,
            ),
        )

    if role == "GOVERNMENT":
        session = welfare_db.get(WelfareSession, jti)
        if (
            session is None
            or session.role != "GOVERNMENT"
            or session.revoked_at is not None
            or session.expires_at < now
        ):
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session revoked or expired.")
        gov = welfare_db.get(GovernmentAccount, subject_id)
        if gov is None or not gov.is_active:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Government account unavailable.",
            )
        return AuthContext(
            jti=jti,
            actor=AuthenticatedActor(
                id=gov.government_id,
                full_name=gov.full_name,
                email=gov.email,
                role="GOVERNMENT",
                redirect_path="/government",
                department=gov.department,
                designation=gov.designation,
                assigned_state=gov.assigned_state,
                assigned_district=gov.assigned_district,
            ),
        )

    raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Unsupported role.")


def require_user_role(
    request: Request,
    health_db: Session = Depends(get_health_db),
) -> AuthenticatedActor:
    """Strictly allow USER accounts only; never shares welfare DB access."""
    token = _extract_token(request)
    try:
        payload = decode_access_token(token)
        subject_id = int(payload["sub"])
        role = str(payload["role"])
        jti = str(payload["jti"])
    except (jwt.ExpiredSignatureError, jwt.InvalidTokenError, KeyError, ValueError) as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired session.") from exc

    if role != "USER":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Private health records are strictly restricted to ordinary user accounts.",
        )

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    session = health_db.get(HealthSession, jti)
    if session is None or session.revoked_at is not None or session.expires_at < now:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session revoked or expired.")
    user = health_db.get(User, subject_id)
    if user is None or not user.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User account unavailable.")

    return AuthenticatedActor(
        id=user.user_id,
        full_name=user.full_name,
        email=user.email,
        role="USER",
        redirect_path="/user",
    )


def require_ngo_role(
    request: Request,
    welfare_db: Session = Depends(get_welfare_db),
) -> AuthenticatedActor:
    """Strictly allow active NGO accounts only; never touches femsense_health."""
    token = _extract_token(request)
    try:
        payload = decode_access_token(token)
        subject_id = int(payload["sub"])
        role = str(payload["role"])
        jti = str(payload["jti"])
    except (jwt.ExpiredSignatureError, jwt.InvalidTokenError, KeyError, ValueError) as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired session.") from exc

    if role != "NGO":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="NGO authorization required.")

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    session = welfare_db.get(WelfareSession, jti)
    if (
        session is None
        or session.role != "NGO"
        or session.revoked_at is not None
        or session.expires_at < now
    ):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session revoked or expired.")
    account = welfare_db.get(NgoAccount, subject_id)
    if account is None or not account.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="NGO account unavailable.")
    ngo = welfare_db.get(NgoProfile, account.ngo_id)
    if ngo is None or ngo.verification_status == "SUSPENDED":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="NGO organization is suspended.")

    return AuthenticatedActor(
        id=account.account_id,
        full_name=account.full_name,
        email=account.email,
        role="NGO",
        redirect_path="/ngo",
        ngo_id=ngo.ngo_id,
        ngo_name=ngo.ngo_name,
    )


def require_government_role(
    request: Request,
    welfare_db: Session = Depends(get_welfare_db),
) -> AuthenticatedActor:
    """Strictly allow active GOVERNMENT accounts only; never touches femsense_health."""
    token = _extract_token(request)
    try:
        payload = decode_access_token(token)
        subject_id = int(payload["sub"])
        role = str(payload["role"])
        jti = str(payload["jti"])
    except (jwt.ExpiredSignatureError, jwt.InvalidTokenError, KeyError, ValueError) as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired session.") from exc

    if role != "GOVERNMENT":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Government authorization required.",
        )

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    session = welfare_db.get(WelfareSession, jti)
    if (
        session is None
        or session.role != "GOVERNMENT"
        or session.revoked_at is not None
        or session.expires_at < now
    ):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session revoked or expired.")
    gov = welfare_db.get(GovernmentAccount, subject_id)
    if gov is None or not gov.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Government account unavailable.")

    return AuthenticatedActor(
        id=gov.government_id,
        full_name=gov.full_name,
        email=gov.email,
        role="GOVERNMENT",
        redirect_path="/government",
        department=gov.department,
        designation=gov.designation,
        assigned_state=gov.assigned_state,
        assigned_district=gov.assigned_district,
    )
