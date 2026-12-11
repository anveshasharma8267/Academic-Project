"""Authentication REST endpoints: register, login, logout, and session identity."""

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import get_health_db, get_welfare_db
from app.middleware.auth import AuthContext, get_current_auth_context
from app.schemas.auth import AuthResponse, AuthenticatedActor, LoginRequest, RegisterRequest
from app.schemas.common import MessageResponse
from app.services.auth_service import authenticate_actor, register_ordinary_user, revoke_session
from app.utils.security import ACCESS_COOKIE_NAME, CSRF_COOKIE_NAME, generate_csrf_token

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


def _set_auth_cookies(response: Response, access_token: str, csrf_token: str) -> None:
    settings = get_settings()
    max_age = settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60
    samesite = settings.COOKIE_SAMESITE.lower()
    response.set_cookie(
        key=ACCESS_COOKIE_NAME,
        value=access_token,
        httponly=True,
        samesite=samesite,  # type: ignore[arg-type]
        secure=settings.COOKIE_SECURE,
        max_age=max_age,
        path="/",
    )
    response.set_cookie(
        key=CSRF_COOKIE_NAME,
        value=csrf_token,
        httponly=False,
        samesite=samesite,  # type: ignore[arg-type]
        secure=settings.COOKIE_SECURE,
        max_age=max_age,
        path="/",
    )


def _clear_auth_cookies(response: Response) -> None:
    settings = get_settings()
    samesite = settings.COOKIE_SAMESITE.lower()
    response.delete_cookie(
        key=ACCESS_COOKIE_NAME, path="/", samesite=samesite, secure=settings.COOKIE_SECURE  # type: ignore[arg-type]
    )
    response.delete_cookie(
        key=CSRF_COOKIE_NAME, path="/", samesite=samesite, secure=settings.COOKIE_SECURE  # type: ignore[arg-type]
    )


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(
    payload: RegisterRequest,
    response: Response,
    health_db: Session = Depends(get_health_db),
) -> AuthResponse:
    """Register an ordinary USER account publicly. Administrative roles are rejected."""
    actor, token = register_ordinary_user(health_db, payload)
    csrf_token = generate_csrf_token()
    _set_auth_cookies(response, token, csrf_token)
    return AuthResponse(
        message="Account created successfully.",
        user=actor,
        csrf_token=csrf_token,
        redirect_path=actor.redirect_path,
    )


@router.post("/login", response_model=AuthResponse)
def login(
    payload: LoginRequest,
    response: Response,
    health_db: Session = Depends(get_health_db),
    welfare_db: Session = Depends(get_welfare_db),
) -> AuthResponse:
    """Authenticate USER, NGO, or GOVERNMENT account and set HttpOnly + CSRF cookies."""
    actor, token = authenticate_actor(health_db, welfare_db, payload)
    csrf_token = generate_csrf_token()
    _set_auth_cookies(response, token, csrf_token)
    return AuthResponse(
        message="Signed in successfully.",
        user=actor,
        csrf_token=csrf_token,
        redirect_path=actor.redirect_path,
    )


@router.post("/logout", response_model=MessageResponse)
def logout(
    response: Response,
    ctx: AuthContext = Depends(get_current_auth_context),
    health_db: Session = Depends(get_health_db),
    welfare_db: Session = Depends(get_welfare_db),
) -> MessageResponse:
    """Revoke the current server-side session and clear auth cookies."""
    revoke_session(
        role=ctx.actor.role,
        jti=ctx.jti,
        health_db=health_db,
        welfare_db=welfare_db,
    )
    _clear_auth_cookies(response)
    return MessageResponse(message="Signed out successfully.")


@router.get("/me", response_model=AuthenticatedActor)
def me(ctx: AuthContext = Depends(get_current_auth_context)) -> AuthenticatedActor:
    """Return the authenticated actor profile and portal redirection path."""
    return ctx.actor
