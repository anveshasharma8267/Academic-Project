"""Fetch and verify publicly accessible authoritative medical guidance into backend/knowledge_base/.

Never fabricates documents or URLs. Logs any unreachable or gated URLs cleanly so the user
can inspect or supply approved PDFs/documents if needed.
"""

from datetime import datetime, timezone
import json
from pathlib import Path
import sys

from bs4 import BeautifulSoup
import httpx

BACKEND_ROOT = Path(__file__).resolve().parent.parent
KB_DIR = BACKEND_ROOT / "knowledge_base"


CANDIDATE_SOURCES = [
    {
        "source_id": "who_pcos_factsheet",
        "title": "Polycystic ovary syndrome — WHO Fact Sheet",
        "organization": "World Health Organization (WHO)",
        "url": "https://www.who.int/news-room/fact-sheets/detail/polycystic-ovary-syndrome",
        "filename": "who_pcos_factsheet.html",
        "topics": ["PCOS symptoms", "PCOS diagnostic considerations", "adolescent menstrual health"],
    },
    {
        "source_id": "who_endometriosis_factsheet",
        "title": "Endometriosis — WHO Fact Sheet",
        "organization": "World Health Organization (WHO)",
        "url": "https://www.who.int/news-room/fact-sheets/detail/endometriosis",
        "filename": "who_endometriosis_factsheet.html",
        "topics": ["Endometriosis symptoms", "pelvic pain", "heavy bleeding"],
    },
    {
        "source_id": "nhs_pcos",
        "title": "Polycystic ovary syndrome (PCOS) — NHS Condition Guide",
        "organization": "National Health Service (NHS UK)",
        "url": "https://www.nhs.uk/conditions/polycystic-ovary-syndrome-pcos/",
        "filename": "nhs_pcos.html",
        "topics": ["PCOS symptoms", "irregular periods", "hirsutism", "acne"],
    },
    {
        "source_id": "nhs_endometriosis",
        "title": "Endometriosis — NHS Condition Guide",
        "organization": "National Health Service (NHS UK)",
        "url": "https://www.nhs.uk/conditions/endometriosis/",
        "filename": "nhs_endometriosis.html",
        "topics": ["Endometriosis symptoms", "pelvic pain", "painful bowel movements"],
    },
    {
        "source_id": "nhs_fibroids",
        "title": "Fibroids — NHS Condition Guide",
        "organization": "National Health Service (NHS UK)",
        "url": "https://www.nhs.uk/conditions/fibroids/",
        "filename": "nhs_fibroids.html",
        "topics": ["Uterine fibroid symptoms", "heavy bleeding", "pelvic pressure"],
    },
    {
        "source_id": "nhs_heavy_periods",
        "title": "Heavy periods — NHS Condition Guide",
        "organization": "National Health Service (NHS UK)",
        "url": "https://www.nhs.uk/conditions/heavy-periods/",
        "filename": "nhs_heavy_periods.html",
        "topics": ["Heavy menstrual bleeding", "warning signs", "when to seek medical care"],
    },
    {
        "source_id": "nichd_pcos_overview",
        "title": "Polycystic Ovary Syndrome (PCOS) — NICHD Health Topic",
        "organization": "NIH / NICHD",
        "url": "https://www.nichd.nih.gov/health/topics/pcos",
        "filename": "nichd_pcos_overview.html",
        "topics": ["PCOS symptoms", "PCOS diagnostic considerations", "limitations of screening"],
    },
    {
        "source_id": "nichd_pcos_symptoms",
        "title": "What are the symptoms of PCOS? — NICHD",
        "organization": "NIH / NICHD",
        "url": "https://www.nichd.nih.gov/health/topics/pcos/conditioninfo/symptoms",
        "filename": "nichd_pcos_symptoms.html",
        "topics": ["PCOS symptoms", "irregular periods", "skin darkening"],
    },
    {
        "source_id": "nichd_pcos_diagnosis",
        "title": "How do health care providers diagnose PCOS? — NICHD",
        "organization": "NIH / NICHD",
        "url": "https://www.nichd.nih.gov/health/topics/pcos/conditioninfo/diagnose",
        "filename": "nichd_pcos_diagnosis.html",
        "topics": ["PCOS diagnostic considerations", "adolescent menstrual health", "hormone tests"],
    },
    {
        "source_id": "nichd_endometriosis_symptoms",
        "title": "What are the symptoms of endometriosis? — NICHD",
        "organization": "NIH / NICHD",
        "url": "https://www.nichd.nih.gov/health/topics/endometri/conditioninfo/symptoms",
        "filename": "nichd_endometriosis_symptoms.html",
        "topics": ["Endometriosis symptoms", "severe cramps", "fatigue"],
    },
    {
        "source_id": "nichd_uterine_fibroids_symptoms",
        "title": "What are the symptoms of uterine fibroids? — NICHD",
        "organization": "NIH / NICHD",
        "url": "https://www.nichd.nih.gov/health/topics/uterine/conditioninfo/symptoms",
        "filename": "nichd_uterine_fibroids_symptoms.html",
        "topics": ["Uterine fibroid symptoms", "heavy menstrual bleeding", "lower back pain"],
    },
    {
        "source_id": "nichd_menstruation_irregularities",
        "title": "What are menstrual irregularities? — NICHD",
        "organization": "NIH / NICHD",
        "url": "https://www.nichd.nih.gov/health/topics/menstruation/conditioninfo/irregularities",
        "filename": "nichd_menstruation_irregularities.html",
        "topics": ["Normal menstrual patterns", "menstrual cycle irregularities", "adolescent menstrual health"],
    },
    {
        "source_id": "nice_ng88_hmb",
        "title": "Heavy menstrual bleeding: assessment and management (NG88)",
        "organization": "National Institute for Health and Care Excellence (NICE)",
        "url": "https://www.nice.org.uk/guidance/ng88/chapter/Recommendations",
        "filename": "nice_ng88_hmb.html",
        "topics": ["Heavy menstrual bleeding", "diagnostic evaluation", "fibroids", "endometriosis"],
    },
]


def _extract_dates(soup: BeautifulSoup) -> tuple[str | None, str | None]:
    pub_date = None
    mod_date = None
    for meta in soup.find_all("meta"):
        name = (meta.get("name") or meta.get("property") or "").lower()
        content = (meta.get("content") or "").strip()
        if not content:
            continue
        if name in ("article:published_time", "dcterms.issued", "publish-date", "date"):
            pub_date = pub_date or content[:32].strip()
        if name in ("article:modified_time", "dcterms.modified", "last-modified", "og:updated_time"):
            mod_date = mod_date or content[:32].strip()
    return pub_date, mod_date


def _looks_like_challenge_or_empty(text: str) -> bool:
    lower = text.lower()
    if len(text.strip()) < 400:
        return True
    blockers = ("enable javascript", "verify you are human", "just a moment", "access denied", "cloudflare")
    return any(b in lower for b in blockers) and len(text.strip()) < 2000


def main() -> None:
    KB_DIR.mkdir(parents=True, exist_ok=True)
    today_iso = datetime.now(timezone.utc).date().isoformat()

    headers = {
        "User-Agent": "FemSenseAI-AcademicResearchBot/1.0 (+educational RAG indexing)",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    }

    manifest_sources = []
    failed_sources = []

    with httpx.Client(timeout=25.0, follow_redirects=True, headers=headers) as client:
        for src in CANDIDATE_SOURCES:
            try:
                resp = client.get(src["url"])
                if resp.status_code != 200:
                    failed_sources.append((src["source_id"], src["url"], f"HTTP {resp.status_code}"))
                    continue

                soup = BeautifulSoup(resp.text, "html.parser")
                main_el = soup.find("main") or soup.find("article") or soup.body or soup
                plain_text = main_el.get_text(" ", strip=True)
                if _looks_like_challenge_or_empty(plain_text):
                    failed_sources.append((src["source_id"], src["url"], "Blocked or insufficient extracted text"))
                    continue

                target_file = KB_DIR / src["filename"]
                target_file.write_text(resp.text, encoding="utf-8")
                pub_date, mod_date = _extract_dates(soup)

                manifest_sources.append(
                    {
                        "source_id": src["source_id"],
                        "title": src["title"],
                        "organization": src["organization"],
                        "source_url": str(resp.url),
                        "publication_date": pub_date,
                        "last_updated_date": mod_date,
                        "retrieval_date": today_iso,
                        "document_version": mod_date or pub_date or today_iso,
                        "review_status": "verified_public_source_unreviewed_clinically",
                        "local_file": src["filename"],
                        "topics": src["topics"],
                        "extracted_char_count": len(plain_text),
                    }
                )
                print(f"[OK] {src['source_id']} <- {resp.url} ({len(plain_text)} chars)")
            except Exception as exc:
                failed_sources.append((src["source_id"], src["url"], f"{type(exc).__name__}: {exc}"))

    manifest = {
        "knowledge_base_version": f"kb-{today_iso}",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "sources": manifest_sources,
        "unavailable_sources": [
            {"source_id": sid, "url": url, "reason": reason}
            for sid, url, reason in failed_sources
        ],
    }
    (KB_DIR / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(f"\nIndexed {len(manifest_sources)} accessible authoritative sources; {len(failed_sources)} unavailable.")
    if failed_sources:
        for sid, url, reason in failed_sources:
            print(f"  [UNAVAILABLE] {sid} ({url}) -> {reason}")


if __name__ == "__main__":
    main()
