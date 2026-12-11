"""System health and readiness endpoints."""

from fastapi import APIRouter, status
from fastapi.responses import JSONResponse

from app.config import get_settings, validate_startup_configuration
from app.database import check_database_connection, health_engine, welfare_engine
from app.schemas.common import HealthCheckResponse, ReadinessResponse

router = APIRouter(tags=["System"])


@router.get("/api/health", response_model=HealthCheckResponse)
def health_check() -> HealthCheckResponse:
    """Return service liveness without touching external dependencies."""
    settings = get_settings()
    return HealthCheckResponse(
        status="ok",
        service=settings.APP_NAME,
        version=settings.APP_VERSION,
        environment=settings.ENVIRONMENT,
    )


@router.get("/api/readiness", response_model=ReadinessResponse)
def readiness_check() -> JSONResponse:
    """Verify dual MySQL connections, ChromaDB directory status, and LLM config readiness."""
    settings = get_settings()
    health_ok, health_msg = check_database_connection(health_engine)
    welfare_ok, welfare_msg = check_database_connection(welfare_engine)

    chroma_dir = settings.chroma_dir
    chroma_ready = chroma_dir.exists() and any(chroma_dir.iterdir())
    warnings = validate_startup_configuration(settings)

    overall_ready = health_ok and welfare_ok
    payload = ReadinessResponse(
        status="ready" if overall_ready else "degraded",
        databases={
            "femsense_health": {
                "status": "connected" if health_ok else "unavailable",
                "detail": health_msg,
            },
            "femsense_welfare": {
                "status": "connected" if welfare_ok else "unavailable",
                "detail": welfare_msg,
            },
        },
        vector_store={
            "status": "initialized" if chroma_ready else "empty_or_unindexed",
            "directory": str(chroma_dir),
        },
        ai_provider={
            "provider": settings.LLM_PROVIDER,
            "model": settings.LLM_MODEL,
            "api_key_configured": bool(settings.GEMINI_API_KEY.strip()),
        },
        warnings=warnings,
    )
    http_status = status.HTTP_200_OK if overall_ready else status.HTTP_503_SERVICE_UNAVAILABLE
    return JSONResponse(status_code=http_status, content=payload.model_dump())
