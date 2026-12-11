"""CLI tool to ingest or rebuild verified medical documents in ChromaDB."""

import argparse
from pathlib import Path
import sys

BACKEND_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_ROOT))

from app.services.rag_service import RagService


def main() -> None:
    parser = argparse.ArgumentParser(description="Index medical knowledge documents into ChromaDB.")
    parser.add_argument(
        "--rebuild",
        action="store_true",
        help="Delete and rebuild the ChromaDB collection from scratch.",
    )
    args = parser.parse_args()

    rag = RagService()
    summary = rag.ingest_documents(rebuild=args.rebuild)
    print("ChromaDB Medical Knowledge Ingestion Summary:")
    for key, val in summary.items():
        print(f"  {key}: {val}")


if __name__ == "__main__":
    main()
