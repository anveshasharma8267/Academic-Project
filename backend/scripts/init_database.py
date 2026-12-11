"""Safe database schema initialization check and Alembic runner for empty development DBs."""

from pathlib import Path
import subprocess
import sys

from sqlalchemy import inspect

BACKEND_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_ROOT))

from app.config import get_settings
from app.database import check_database_connection, health_engine, welfare_engine


def run_alembic_upgrade(ini_filename: str) -> None:
    """Invoke Alembic upgrade head safely using the current Python interpreter."""
    subprocess.run(
        [sys.executable, "-m", "alembic", "-c", str(BACKEND_ROOT / ini_filename), "upgrade", "head"],
        cwd=str(BACKEND_ROOT),
        check=True,
    )


def main() -> None:
    settings = get_settings()
    print(f"Checking MySQL connectivity on {settings.MYSQL_HOST}:{settings.MYSQL_PORT}...")

    h_ok, h_msg = check_database_connection(health_engine)
    w_ok, w_msg = check_database_connection(welfare_engine)

    if not h_ok or not w_ok:
        print(f"femsense_health connectivity: {h_ok} ({h_msg})")
        print(f"femsense_welfare connectivity: {w_ok} ({w_msg})")
        print(
            "Unable to connect to MySQL with runtime credentials. Ensure backend/sql/create_databases.sql "
            "has been executed by a MySQL administrator and MYSQL_HEALTH_PASSWORD / "
            "MYSQL_WELFARE_PASSWORD are set in backend/.env."
        )
        sys.exit(1)

    health_tables = inspect(health_engine).get_table_names()
    welfare_tables = inspect(welfare_engine).get_table_names()

    print(f"Existing tables in {settings.HEALTH_DB_NAME}: {health_tables}")
    print(f"Existing tables in {settings.WELFARE_DB_NAME}: {welfare_tables}")

    print("Running Alembic migrations for femsense_health...")
    run_alembic_upgrade("alembic_health.ini")

    print("Running Alembic migrations for femsense_welfare...")
    run_alembic_upgrade("alembic_welfare.ini")

    print("Database initialization completed safely.")


if __name__ == "__main__":
    main()
