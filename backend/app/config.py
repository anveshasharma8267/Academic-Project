"""Application configuration loaded from environment variables with validation."""

from functools import lru_cache
from pathlib import Path
from urllib.parse import quote_plus

from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


BACKEND_ROOT = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    """Typed runtime settings validated at startup."""

    model_config = SettingsConfigDict(
        env_file=str(BACKEND_ROOT / ".env"),
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )

    ENVIRONMENT: str = Field(default="development")
    APP_NAME: str = Field(default="FemSense AI API")
    APP_VERSION: str = Field(default="1.0.0")

    # MySQL connectivity
    MYSQL_HOST: str = Field(default="localhost")
    MYSQL_PORT: int = Field(default=3306)

    MYSQL_HEALTH_USER: str = Field(default="femsense_health_app")
    MYSQL_HEALTH_PASSWORD: str = Field(default="")
    HEALTH_DB_NAME: str = Field(default="femsense_health")
    HEALTH_DATABASE_URL: str = Field(default="")

    MYSQL_WELFARE_USER: str = Field(default="femsense_welfare_app")
    MYSQL_WELFARE_PASSWORD: str = Field(default="")
    WELFARE_DB_NAME: str = Field(default="femsense_welfare")
    WELFARE_DATABASE_URL: str = Field(default="")

    TEST_HEALTH_DB_NAME: str = Field(default="femsense_health_test")
    TEST_WELFARE_DB_NAME: str = Field(default="femsense_welfare_test")

    # Security & JWT
    JWT_SECRET_KEY: str = Field(default="")
    JWT_ALGORITHM: str = Field(default="HS256")
    ACCESS_TOKEN_EXPIRE_MINUTES: int = Field(default=60, ge=5, le=1440)
    COOKIE_SECURE: bool = Field(default=False)
    COOKIE_SAMESITE: str = Field(default="lax")
    FRONTEND_URL: str = Field(default="http://localhost:3000")

    # AI / RAG
    LLM_PROVIDER: str = Field(default="gemini")
    GEMINI_API_KEY: str = Field(default="")
    LLM_MODEL: str = Field(default="gemini-3.1-flash-lite")
    LLM_FALLBACK_MODELS: str = Field(default="gemini-flash-lite-latest,gemini-2.5-flash-lite")
    EMBEDDING_MODEL: str = Field(default="all-MiniLM-L6-v2")
    LLM_TIMEOUT_SECONDS: int = Field(default=30, ge=5, le=120)

    CHROMA_PERSIST_DIRECTORY: str = Field(default=str(BACKEND_ROOT / "vector_store"))
    KNOWLEDGE_BASE_DIRECTORY: str = Field(default=str(BACKEND_ROOT / "knowledge_base"))
    RAG_CHUNK_SIZE: int = Field(default=650, ge=200, le=1500)
    RAG_CHUNK_OVERLAP: int = Field(default=100, ge=20, le=400)
    RAG_TOP_K: int = Field(default=6, ge=1, le=20)
    RAG_MAX_DISTANCE: float = Field(default=0.85, ge=0.1, le=2.0)

    # Storage & Privacy
    UPLOAD_DIRECTORY: str = Field(default=str(BACKEND_ROOT / "uploads"))
    MAX_UPLOAD_SIZE_MB: int = Field(default=5, ge=1, le=20)
    ALLOW_REAL_MINOR_DATA: bool = Field(default=False)
    RATE_LIMIT_REQUESTS_PER_MINUTE: int = Field(default=120, ge=10, le=2000)

    @model_validator(mode="after")
    def validate_paths_and_urls(self) -> "Settings":
        """Normalize relative storage paths and verify non-empty production secrets."""
        if self.ENVIRONMENT == "production" and len(self.JWT_SECRET_KEY.strip()) < 32:
            raise ValueError("JWT_SECRET_KEY must be at least 32 characters in production.")
        if self.ENVIRONMENT == "production":
            self.COOKIE_SECURE = True
            if self.COOKIE_SAMESITE.lower() == "lax":
                self.COOKIE_SAMESITE = "none"
        return self

    def build_mysql_url(self, user: str, password: str, db_name: str) -> str:
        """Build a SQLAlchemy PyMySQL URL with UTF8MB4 charset."""
        encoded_user = quote_plus(user)
        encoded_pwd = quote_plus(password)
        return (
            f"mysql+pymysql://{encoded_user}:{encoded_pwd}"
            f"@{self.MYSQL_HOST}:{self.MYSQL_PORT}/{db_name}?charset=utf8mb4"
        )

    @property
    def resolved_health_db_url(self) -> str:
        """Return configured health DB URL or construct from MySQL fields."""
        if self.HEALTH_DATABASE_URL.strip():
            return self.HEALTH_DATABASE_URL.strip()
        return self.build_mysql_url(
            self.MYSQL_HEALTH_USER,
            self.MYSQL_HEALTH_PASSWORD,
            self.HEALTH_DB_NAME,
        )

    @property
    def resolved_welfare_db_url(self) -> str:
        """Return configured welfare DB URL or construct from MySQL fields."""
        if self.WELFARE_DATABASE_URL.strip():
            return self.WELFARE_DATABASE_URL.strip()
        return self.build_mysql_url(
            self.MYSQL_WELFARE_USER,
            self.MYSQL_WELFARE_PASSWORD,
            self.WELFARE_DB_NAME,
        )

    def resolve_path(self, configured: str) -> Path:
        """Resolve relative directories reliably against backend root."""
        p = Path(configured)
        return p if p.is_absolute() else (BACKEND_ROOT / p).resolve()

    @property
    def chroma_dir(self) -> Path:
        return self.resolve_path(self.CHROMA_PERSIST_DIRECTORY)

    @property
    def knowledge_base_dir(self) -> Path:
        return self.resolve_path(self.KNOWLEDGE_BASE_DIRECTORY)

    @property
    def upload_dir(self) -> Path:
        return self.resolve_path(self.UPLOAD_DIRECTORY)


@lru_cache
def get_settings() -> Settings:
    """Return cached settings instance."""
    return Settings()


def validate_startup_configuration(settings: Settings) -> list[str]:
    """Return non-fatal configuration warnings for development diagnostics."""
    warnings: list[str] = []
    if not settings.JWT_SECRET_KEY or len(settings.JWT_SECRET_KEY) < 32:
        warnings.append("JWT_SECRET_KEY is unset or shorter than 32 chars; run scripts/generate_jwt_secret.py.")
    if not settings.HEALTH_DATABASE_URL and not settings.MYSQL_HEALTH_PASSWORD:
        warnings.append("MYSQL_HEALTH_PASSWORD is empty; configure backend/.env for femsense_health connectivity.")
    if not settings.WELFARE_DATABASE_URL and not settings.MYSQL_WELFARE_PASSWORD:
        warnings.append("MYSQL_WELFARE_PASSWORD is empty; configure backend/.env for femsense_welfare connectivity.")
    if not settings.GEMINI_API_KEY:
        warnings.append("GEMINI_API_KEY is not configured; live LLM assessments will return unavailable status.")
    return warnings
