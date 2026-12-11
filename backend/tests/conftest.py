"""Pytest fixtures for isolated MySQL test databases and FastAPI TestClient."""

from collections.abc import Generator
import os
from pathlib import Path
import sys

from fastapi.testclient import TestClient
import pytest
from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session, sessionmaker

BACKEND_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_ROOT))

# Ensure deterministic JWT secret in test environments without mutating production .env
if not os.environ.get("JWT_SECRET_KEY"):
    os.environ["JWT_SECRET_KEY"] = "test_only_ephemeral_jwt_secret_key_at_least_32_bytes_long"

from app.config import get_settings
from app.database import HealthBase, WelfareBase, get_health_db, get_welfare_db
from app.main import create_app


def _build_test_engines():
    settings = get_settings()
    if not settings.MYSQL_HEALTH_PASSWORD and not settings.HEALTH_DATABASE_URL:
        return None, None, "MySQL runtime credentials not configured in backend/.env"
    if not settings.MYSQL_WELFARE_PASSWORD and not settings.WELFARE_DATABASE_URL:
        return None, None, "MySQL welfare credentials not configured in backend/.env"

    h_url = settings.build_mysql_url(
        settings.MYSQL_HEALTH_USER,
        settings.MYSQL_HEALTH_PASSWORD,
        settings.TEST_HEALTH_DB_NAME,
    )
    w_url = settings.build_mysql_url(
        settings.MYSQL_WELFARE_USER,
        settings.MYSQL_WELFARE_PASSWORD,
        settings.TEST_WELFARE_DB_NAME,
    )
    try:
        h_engine = create_engine(h_url, pool_pre_ping=True, future=True)
        w_engine = create_engine(w_url, pool_pre_ping=True, future=True)
        with h_engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        with w_engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return h_engine, w_engine, None
    except Exception as exc:
        return None, None, f"Isolated MySQL test DB unavailable ({type(exc).__name__})"


@pytest.fixture(scope="session")
def mysql_test_engines():
    h_engine, w_engine, err = _build_test_engines()
    if err or h_engine is None or w_engine is None:
        pytest.skip(err or "Isolated MySQL test databases unavailable.")
    HealthBase.metadata.drop_all(bind=h_engine)
    WelfareBase.metadata.drop_all(bind=w_engine)
    HealthBase.metadata.create_all(bind=h_engine)
    WelfareBase.metadata.create_all(bind=w_engine)
    yield h_engine, w_engine
    HealthBase.metadata.drop_all(bind=h_engine)
    WelfareBase.metadata.drop_all(bind=w_engine)
    h_engine.dispose()
    w_engine.dispose()


@pytest.fixture()
def db_sessions(mysql_test_engines) -> Generator[tuple[Session, Session], None, None]:
    h_engine, w_engine = mysql_test_engines
    HealthTestSession = sessionmaker(bind=h_engine, autoflush=False, autocommit=False, expire_on_commit=False)
    WelfareTestSession = sessionmaker(bind=w_engine, autoflush=False, autocommit=False, expire_on_commit=False)

    # Clean rows between tests without dropping tables
    with h_engine.begin() as conn:
        conn.execute(text("SET FOREIGN_KEY_CHECKS = 0"))
        for table in reversed(HealthBase.metadata.sorted_tables):
            conn.execute(text(f"TRUNCATE TABLE `{table.name}`"))
        conn.execute(text("SET FOREIGN_KEY_CHECKS = 1"))

    with w_engine.begin() as conn:
        conn.execute(text("SET FOREIGN_KEY_CHECKS = 0"))
        for table in reversed(WelfareBase.metadata.sorted_tables):
            conn.execute(text(f"TRUNCATE TABLE `{table.name}`"))
        conn.execute(text("SET FOREIGN_KEY_CHECKS = 1"))

    h_db = HealthTestSession()
    w_db = WelfareTestSession()
    try:
        yield h_db, w_db
    finally:
        h_db.close()
        w_db.close()


@pytest.fixture()
def client(mysql_test_engines, db_sessions) -> Generator[TestClient, None, None]:
    h_engine, w_engine = mysql_test_engines
    HealthTestSession = sessionmaker(bind=h_engine, autoflush=False, autocommit=False, expire_on_commit=False)
    WelfareTestSession = sessionmaker(bind=w_engine, autoflush=False, autocommit=False, expire_on_commit=False)

    app = create_app()

    def override_health_db():
        db = HealthTestSession()
        try:
            yield db
        finally:
            db.close()

    def override_welfare_db():
        db = WelfareTestSession()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_health_db] = override_health_db
    app.dependency_overrides[get_welfare_db] = override_welfare_db

    with TestClient(app) as tc:
        yield tc
