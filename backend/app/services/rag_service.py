"""ChromaDB Retrieval-Augmented Generation pipeline for verified medical guidelines."""

from dataclasses import dataclass
import hashlib
import json
from pathlib import Path
import re
from typing import Any

from bs4 import BeautifulSoup
import chromadb
from chromadb.utils.embedding_functions import DefaultEmbeddingFunction
from pypdf import PdfReader

from app.config import get_settings


COLLECTION_NAME = "femsense_medical_knowledge"


@dataclass(frozen=True)
class MedicalSourceMeta:
    """Verified medical document metadata stored in manifest.json."""

    source_id: str
    title: str
    organization: str
    source_url: str
    publication_date: str | None
    last_updated_date: str | None
    retrieval_date: str
    document_version: str
    review_status: str
    local_file: str
    topics: list[str]


@dataclass(frozen=True)
class RetrievedContextChunk:
    """Retrieved knowledge snippet paired with similarity distance and manifest metadata."""

    chunk_id: str
    source_id: str
    title: str
    organization: str
    source_url: str
    document_version: str
    retrieval_date: str
    content: str
    distance: float


def load_source_manifest(kb_dir: Path | None = None) -> tuple[str, dict[str, MedicalSourceMeta]]:
    """Load and validate knowledge_base/manifest.json."""
    settings = get_settings()
    base_dir = kb_dir or settings.knowledge_base_dir
    manifest_path = base_dir / "manifest.json"
    if not manifest_path.exists():
        return "uninitialized", {}

    raw = json.loads(manifest_path.read_text(encoding="utf-8"))
    kb_version = str(raw.get("knowledge_base_version", "1.0.0"))
    sources: dict[str, MedicalSourceMeta] = {}
    for item in raw.get("sources", []):
        meta = MedicalSourceMeta(
            source_id=item["source_id"],
            title=item["title"],
            organization=item["organization"],
            source_url=item["source_url"],
            publication_date=item.get("publication_date"),
            last_updated_date=item.get("last_updated_date"),
            retrieval_date=item["retrieval_date"],
            document_version=item.get("document_version", "1.0"),
            review_status=item.get("review_status", "academic_verified_source"),
            local_file=item["local_file"],
            topics=list(item.get("topics", [])),
        )
        sources[meta.source_id] = meta
    return kb_version, sources


def extract_text_from_file(file_path: Path) -> str:
    """Extract clean readable text from PDF, HTML, or plain text/markdown files."""
    suffix = file_path.suffix.lower()
    if suffix == ".pdf":
        reader = PdfReader(str(file_path))
        pages = [page.extract_text() or "" for page in reader.pages]
        raw_text = "\n".join(pages)
    elif suffix in (".html", ".htm"):
        html = file_path.read_text(encoding="utf-8", errors="replace")
        soup = BeautifulSoup(html, "html.parser")
        for tag in soup(["script", "style", "nav", "footer", "header", "noscript", "aside"]):
            tag.decompose()
        main = soup.find("main") or soup.find("article") or soup.body or soup
        raw_text = main.get_text(separator="\n")
    else:
        raw_text = file_path.read_text(encoding="utf-8", errors="replace")

    return clean_extracted_text(raw_text)


def clean_extracted_text(text: str) -> str:
    """Normalize whitespace and drop empty boilerplate lines."""
    lines = []
    for line in text.splitlines():
        normalized = re.sub(r"\s+", " ", line).strip()
        if normalized:
            lines.append(normalized)
    return "\n".join(lines)


def chunk_text(text: str, chunk_size_tokens: int = 650, overlap_tokens: int = 100) -> list[str]:
    """Split text into overlapping word-token chunks while avoiding empty fragments."""
    words = text.split()
    if not words:
        return []
    if chunk_size_tokens <= overlap_tokens:
        overlap_tokens = max(0, chunk_size_tokens // 4)

    step = max(1, chunk_size_tokens - overlap_tokens)
    chunks: list[str] = []
    for start in range(0, len(words), step):
        segment = words[start : start + chunk_size_tokens]
        if not segment:
            continue
        chunk_str = " ".join(segment).strip()
        if len(chunk_str) >= 40:
            chunks.append(chunk_str)
        if start + chunk_size_tokens >= len(words):
            break
    return chunks


class RagService:
    """Persistent ChromaDB retrieval & ingestion service using local embeddings."""

    def __init__(self, persist_dir: Path | None = None, kb_dir: Path | None = None) -> None:
        settings = get_settings()
        self.persist_dir = persist_dir or settings.chroma_dir
        self.kb_dir = kb_dir or settings.knowledge_base_dir
        self.chunk_size = settings.RAG_CHUNK_SIZE
        self.chunk_overlap = settings.RAG_CHUNK_OVERLAP
        self.top_k = settings.RAG_TOP_K
        self.max_distance = settings.RAG_MAX_DISTANCE
        self.persist_dir.mkdir(parents=True, exist_ok=True)
        self._client = chromadb.PersistentClient(path=str(self.persist_dir))
        self._embedder = DefaultEmbeddingFunction()

    def _get_collection(self):
        return self._client.get_or_create_collection(
            name=COLLECTION_NAME,
            embedding_function=self._embedder,
            metadata={"hnsw:space": "cosine"},
        )

    def ingest_documents(self, rebuild: bool = False) -> dict[str, Any]:
        """Ingest approved medical knowledge documents from manifest.json into ChromaDB."""
        if rebuild:
            try:
                self._client.delete_collection(name=COLLECTION_NAME)
            except Exception:
                pass

        collection = self._get_collection()
        kb_version, manifest = load_source_manifest(self.kb_dir)
        if not manifest:
            return {
                "knowledge_base_version": kb_version,
                "documents_processed": 0,
                "chunks_indexed": 0,
                "skipped_existing": 0,
                "missing_files": [],
            }

        existing_ids = set(collection.get(include=[])["ids"])
        documents_processed = 0
        chunks_indexed = 0
        skipped_existing = 0
        missing_files: list[str] = []

        for source in manifest.values():
            doc_path = (self.kb_dir / source.local_file).resolve()
            if not doc_path.exists():
                missing_files.append(source.local_file)
                continue

            text = extract_text_from_file(doc_path)
            doc_hash = hashlib.sha256(text.encode("utf-8")).hexdigest()[:12]
            chunks = chunk_text(text, self.chunk_size, self.chunk_overlap)
            if not chunks:
                continue

            documents_processed += 1
            batch_ids: list[str] = []
            batch_docs: list[str] = []
            batch_metas: list[dict[str, Any]] = []

            for idx, chunk in enumerate(chunks):
                chunk_id = f"{source.source_id}::{doc_hash}::{idx:04d}"
                if chunk_id in existing_ids:
                    skipped_existing += 1
                    continue
                batch_ids.append(chunk_id)
                batch_docs.append(chunk)
                batch_metas.append(
                    {
                        "source_id": source.source_id,
                        "title": source.title,
                        "organization": source.organization,
                        "source_url": source.source_url,
                        "document_version": source.document_version,
                        "review_status": source.review_status,
                        "retrieval_date": source.retrieval_date,
                        "chunk_index": idx,
                        "content_hash": doc_hash,
                    }
                )

            if batch_ids:
                collection.upsert(ids=batch_ids, documents=batch_docs, metadatas=batch_metas)
                chunks_indexed += len(batch_ids)

        return {
            "knowledge_base_version": kb_version,
            "documents_processed": documents_processed,
            "chunks_indexed": chunks_indexed,
            "skipped_existing": skipped_existing,
            "total_collection_chunks": collection.count(),
            "missing_files": missing_files,
        }

    def collection_count(self) -> int:
        """Return total indexed medical chunks in ChromaDB."""
        try:
            return self._get_collection().count()
        except Exception:
            return 0

    def retrieve(
        self,
        query_text: str,
        *,
        top_k: int | None = None,
        max_distance: float | None = None,
    ) -> tuple[str, list[RetrievedContextChunk]]:
        """Retrieve semantically relevant verified medical excerpts from ChromaDB."""
        kb_version, manifest = load_source_manifest(self.kb_dir)
        collection = self._get_collection()
        total = collection.count()
        if total == 0 or not query_text.strip():
            return kb_version, []

        k = min(top_k or self.top_k, total)
        threshold = max_distance if max_distance is not None else self.max_distance
        res = collection.query(
            query_texts=[query_text],
            n_results=k,
            include=["documents", "metadatas", "distances"],
        )

        ids = (res.get("ids") or [[]])[0]
        docs = (res.get("documents") or [[]])[0]
        metas = (res.get("metadatas") or [[]])[0]
        distances = (res.get("distances") or [[]])[0]

        results: list[RetrievedContextChunk] = []
        for cid, doc, meta, dist in zip(ids, docs, metas, distances):
            if dist is not None and float(dist) > threshold:
                continue
            source_id = str(meta.get("source_id", ""))
            manifest_entry = manifest.get(source_id)
            if manifest_entry is None:
                continue
            results.append(
                RetrievedContextChunk(
                    chunk_id=cid,
                    source_id=source_id,
                    title=manifest_entry.title,
                    organization=manifest_entry.organization,
                    source_url=manifest_entry.source_url,
                    document_version=manifest_entry.document_version,
                    retrieval_date=manifest_entry.retrieval_date,
                    content=doc,
                    distance=round(float(dist), 4) if dist is not None else 0.0,
                )
            )
        return kb_version, results
