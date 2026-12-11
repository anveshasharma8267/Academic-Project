"""Authentication and session schemas with strict extra-field rejection."""

from typing import Literal
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.utils.validators import validate_password_strength


class RegisterRequest(BaseModel):
    """Public registration schema strictly limited to ordinary USER accounts."""

    model_config = ConfigDict(extra="forbid")

    full_name: str = Field(..., min_length=2, max_length=150)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)
    confirm_password: str = Field(..., min_length=8, max_length=128)
    accept_privacy_notice: bool = Field(...)

    @field_validator("full_name")
    @classmethod
    def clean_name(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Full name must contain at least 2 characters.")
        return cleaned

    @field_validator("password")
    @classmethod
    def check_password(cls, value: str) -> str:
        return validate_password_strength(value)

    @field_validator("accept_privacy_notice")
    @classmethod
    def check_consent(cls, value: bool) -> bool:
        if not value:
            raise ValueError("You must accept the privacy notice before creating an account.")
        return value


class LoginRequest(BaseModel):
    """Email + password login request across USER, NGO, or GOVERNMENT portals."""

    model_config = ConfigDict(extra="forbid")

    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)
    portal: Literal["USER", "NGO", "GOVERNMENT"] | None = None


class AuthenticatedActor(BaseModel):
    """Unified authenticated principal returned by /api/auth/me and login."""

    id: int
    full_name: str
    email: EmailStr
    role: Literal["USER", "NGO", "GOVERNMENT"]
    redirect_path: str
    # NGO context (null for USER and GOVERNMENT)
    ngo_id: int | None = None
    ngo_name: str | None = None
    # Government context (null for USER and NGO)
    department: str | None = None
    designation: str | None = None
    assigned_state: str | None = None
    assigned_district: str | None = None


class AuthResponse(BaseModel):
    """Response returned on successful login or registration."""

    message: str
    user: AuthenticatedActor
    csrf_token: str
    redirect_path: str
