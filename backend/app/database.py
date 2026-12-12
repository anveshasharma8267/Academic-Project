"""Dual-database SQLAlchemy 2.x setup isolating femsense_health and femsense_welfare."""

from collections.abc import Generator
from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import get_settings


class HealthBase(DeclarativeBase):
    """Declarative base exclusively for Database A (femsense_health)."""


class WelfareBase(DeclarativeBase):
    """Declarative base exclusively for Database B (femsense_welfare)."""


def _create_mysql_engine(url: str) -> Engine:
    if url.startswith("sqlite"):
        return create_engine(
            url,
            connect_args={"check_same_thread": False},
            future=True,
        )
    return create_engine(
        url,
        pool_pre_ping=True,
        pool_recycle=1800,
        pool_size=10,
        max_overflow=20,
        future=True,
    )


_settings = get_settings()

health_engine: Engine = _create_mysql_engine(_settings.resolved_health_db_url)
welfare_engine: Engine = _create_mysql_engine(_settings.resolved_welfare_db_url)

HealthSessionLocal = sessionmaker(
    bind=health_engine,
    autoflush=False,
    autocommit=False,
    expire_on_commit=False,
)

WelfareSessionLocal = sessionmaker(
    bind=welfare_engine,
    autoflush=False,
    autocommit=False,
    expire_on_commit=False,
)


def get_health_db() -> Generator[Session, None, None]:
    """Yield a transactional session bound exclusively to femsense_health."""
    db = HealthSessionLocal()
    try:
        yield db
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def get_welfare_db() -> Generator[Session, None, None]:
    """Yield a transactional session bound exclusively to femsense_welfare."""
    db = WelfareSessionLocal()
    try:
        yield db
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def check_database_connection(engine: Engine) -> tuple[bool, str]:
    """Verify MySQL connectivity without exposing connection credentials."""
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return True, "connected"
    except Exception as exc:  # pragma: no cover - runtime connectivity check
        return False, type(exc).__name__
