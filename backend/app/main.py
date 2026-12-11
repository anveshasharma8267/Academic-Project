"""FemSense AI FastAPI application entry point."""

from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI, HTTPException, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import get_settings, validate_startup_configuration
from app.middleware.csrf import CSRFCookieMiddleware
from app.middleware.rate_limit import SlidingWindowRateLimiter
from app.routes import auth, government, ngo, system, user


logger = logging.getLogger("femsense.app")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings = get_settings()
    for warning in validate_startup_configuration(settings):
        logger.warning("Configuration notice: %s", warning)
    settings.upload_dir.mkdir(parents=True, exist_ok=True)
    settings.chroma_dir.mkdir(parents=True, exist_ok=True)
    yield


def create_app() -> FastAPI:
    """Construct and configure the FastAPI application instance."""
    settings = get_settings()

    app = FastAPI(
        title=settings.APP_NAME,
        version=settings.APP_VERSION,
        description=(
            "FemSense AI — Intelligent Menstrual Health & Public Health Monitoring Platform. "
            "Academic MVP featuring strictly isolated health and welfare databases, deterministic "
            "safety checks, and ChromaDB + Gemini RAG health screening."
        ),
        lifespan=lifespan,
    )

    allowed_origins = [
        settings.FRONTEND_URL.rstrip("/"),
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ]
    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(dict.fromkeys(allowed_origins)),
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "Authorization", "X-CSRF-Token"],
    )
    app.add_middleware(CSRFCookieMiddleware)
    app.add_middleware(SlidingWindowRateLimiter)

    @app.exception_handler(HTTPException)
    async def http_exception_handler(_request: Request, exc: HTTPException) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "detail": str(exc.detail),
                "error_code": f"http_{exc.status_code}",
            },
        )

    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(_request: Request, exc: RequestValidationError) -> JSONResponse:
        sanitized_errors = [
            {"loc": err.get("loc", []), "msg": err.get("msg", "Invalid input"), "type": err.get("type", "")}
            for err in exc.errors()
        ]
        first_msg = sanitized_errors[0]["msg"] if sanitized_errors else "Validation error"
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            content={
                "detail": first_msg,
                "error_code": "validation_error",
                "errors": sanitized_errors,
            },
        )

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(_request: Request, exc: Exception) -> JSONResponse:
        logger.error("Unhandled server error (%s)", type(exc).__name__)
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={
                "detail": "An unexpected internal error occurred.",
                "error_code": "internal_server_error",
            },
        )

    app.include_router(system.router)
    app.include_router(auth.router)
    app.include_router(user.router)
    app.include_router(ngo.router)
    app.include_router(government.router)

    return app


app = create_app()
