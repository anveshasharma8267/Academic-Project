# RAG & Safety Pipeline Architecture — FemSense AI

## 1. Knowledge Ingestion Pipeline (`backend/app/services/rag_service.py`)
1. **Manifest Governance (`backend/knowledge_base/manifest.json`):** Every ingested source carries `source_id`, `title`, `organization`, `source_url`, `publication_date`, `last_updated_date`, `retrieval_date`, `document_version`, `review_status`, and `local_file`.
2. **Text Extraction:** HTML documents are parsed with `BeautifulSoup` (stripping `<script>`, `<style>`, `<nav>`, `<footer>`, `<aside>`, prioritizing `<main>`/`<article>`). PDF documents use `pypdf.PdfReader`.
3. **Chunking & Deduplication:** Cleaned text is split into overlapping word-token chunks (`RAG_CHUNK_SIZE=650`, `RAG_CHUNK_OVERLAP=100`). Each chunk receives a deterministic ID (`{source_id}::{sha256[:12]}::{index:04d}`) so re-running `scripts/ingest_documents.py` without `--rebuild` never duplicates embeddings.
4. **Local Vector Storage:** Chunks are embedded locally on CPU using ChromaDB's `DefaultEmbeddingFunction` (`all-MiniLM-L6-v2` ONNX) and persisted in `backend/vector_store/` (`hnsw:space = cosine`). No private user health records are ever embedded into ChromaDB.

## 2. Deterministic Safety Engine (`backend/app/services/safety_service.py`)
Evaluated before and enforced after LLM inference:
- `RULE_PREGNANCY_PAIN_BLEEDING`: Possible pregnancy (`yes`/`unsure`) + pelvic pain, severe cramps, heavy/prolonged/intermenstrual bleeding, dizziness, or fainting → forces `urgent_medical_attention`.
- `RULE_HEAVY_BLEEDING_SYNCOPE`: Heavy/prolonged bleeding + dizziness or fainting → forces `urgent_medical_attention`.
- `RULE_SEVERE_ACUTE_PAIN_OR_SYNCOPE`: Fainting or severe acute pelvic pain → forces `urgent_medical_attention`.
- `RULE_PROMPT_EVALUATION_FEATURES`: Severe pain (`>= 8/10`), severe heavy bleeding, or bleeding between periods → elevates minimum concern to `prompt_medical_evaluation`.
- `RULE_ADOLESCENT_CONSIDERATION`: Age `< 18` → appends physiological HPO-axis immaturity and non-adult cutoff guidance.

## 3. De-Identified Gemini Inference & Citation Validation (`backend/app/services/llm_service.py`)
- Verifies active `ai_external_processing` consent in MySQL.
- Strips `full_name`, `email`, `user_id`, and account metadata before constructing the prompt.
- Wraps user fields and retrieved chunks in XML boundaries and instructs `GeminiProvider` (`google-genai` SDK) to treat user notes as untrusted data.
- Enforces `LLMStructuredAssessment` via Pydantic `response_schema`.
- Filters out any `source_id` not present in the request's retrieved ChromaDB chunks and downgrades unverified claims to `insufficient_evidence`.
- If `GEMINI_API_KEY` is absent, retrieval is empty, or the API times out, returns an honest `unavailable` or `insufficient_information` envelope (while still preserving deterministic urgent warning signs).
