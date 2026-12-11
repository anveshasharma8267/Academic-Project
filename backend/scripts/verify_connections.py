"""Verify MySQL (health, welfare, test DBs), ChromaDB, and Gemini API connectivity safely."""

from pathlib import Path
import sys

from google import genai
from sqlalchemy import create_engine, text

BACKEND_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_ROOT))

from app.config import get_settings
from app.database import check_database_connection, health_engine, welfare_engine
from app.services.rag_service import RagService


def _check_test_db(url: str) -> tuple[bool, str]:
    try:
        eng = create_engine(url, pool_pre_ping=True, future=True)
        with eng.connect() as conn:
            conn.execute(text("SELECT 1"))
        eng.dispose()
        return True, "connected"
    except Exception as exc:
        return False, type(exc).__name__


def main() -> None:
    settings = get_settings()
    all_ok = True

    print("=== FemSense AI Connectivity Verification (secrets redacted) ===")

    h_ok, h_msg = check_database_connection(health_engine)
    w_ok, w_msg = check_database_connection(welfare_engine)
    print(f"[MySQL] {settings.HEALTH_DB_NAME}: {'OK' if h_ok else 'FAILED'} ({h_msg})")
    print(f"[MySQL] {settings.WELFARE_DB_NAME}: {'OK' if w_ok else 'FAILED'} ({w_msg})")

    ht_ok, ht_msg = _check_test_db(
        settings.build_mysql_url(
            settings.MYSQL_HEALTH_USER, settings.MYSQL_HEALTH_PASSWORD, settings.TEST_HEALTH_DB_NAME
        )
    )
    wt_ok, wt_msg = _check_test_db(
        settings.build_mysql_url(
            settings.MYSQL_WELFARE_USER, settings.MYSQL_WELFARE_PASSWORD, settings.TEST_WELFARE_DB_NAME
        )
    )
    print(f"[MySQL Test] {settings.TEST_HEALTH_DB_NAME}: {'OK' if ht_ok else 'FAILED'} ({ht_msg})")
    print(f"[MySQL Test] {settings.TEST_WELFARE_DB_NAME}: {'OK' if wt_ok else 'FAILED'} ({wt_msg})")
    if not (h_ok and w_ok and ht_ok and wt_ok):
        all_ok = False

    rag = RagService()
    chunk_count = rag.collection_count()
    print(f"[ChromaDB] Collection chunks: {chunk_count} ({'OK' if chunk_count > 0 else 'EMPTY'})")
    if chunk_count == 0:
        all_ok = False

    if not settings.GEMINI_API_KEY.strip():
        print("[Gemini API] NOT CONFIGURED (GEMINI_API_KEY is empty)")
        all_ok = False
    else:
        try:
            client = genai.Client(api_key=settings.GEMINI_API_KEY.strip())
            resp = client.models.generate_content(
                model=settings.LLM_MODEL,
                contents="Reply with OK",
            )
            print(f"[Gemini API] OK (model={settings.LLM_MODEL}, response_len={len(resp.text or '')})")
        except Exception as exc:
            print(f"[Gemini API] FAILED ({type(exc).__name__})")
            all_ok = False

    sys.exit(0 if all_ok else 1)


if __name__ == "__main__":
    main()
