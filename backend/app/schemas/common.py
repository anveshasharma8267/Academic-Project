"""Shared Pydantic schemas for consistent API error & status envelopes."""

from typing import Any
from pydantic import BaseModel, Field


class ErrorResponse(BaseModel):
    """Consistent error envelope returned across all API endpoints."""

    detail: str
    error_code: str = Field(default="bad_request")
    errors: list[dict[str, Any]] | None = None


class MessageResponse(BaseModel):
    """Simple confirmation envelope."""

    message: str


class HealthCheckResponse(BaseModel):
    """Liveness probe response."""

    status: str
    service: str
    version: str
    environment: str


class ReadinessResponse(BaseModel):
    """Readiness probe verifying both MySQL databases and vector store availability."""

    status: str
    databases: dict[str, dict[str, str]]
    vector_store: dict[str, str | int]
    ai_provider: dict[str, str | bool]
    warnings: list[str]
