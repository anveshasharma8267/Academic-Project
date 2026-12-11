"""Configurable file storage adapter and secure EXIF-stripping image upload handler."""

from abc import ABC, abstractmethod
from io import BytesIO
from pathlib import Path
import uuid

from fastapi import HTTPException, UploadFile, status
from PIL import Image, ImageOps, UnidentifiedImageError

from app.config import get_settings


ALLOWED_IMAGE_FORMATS = {
    "JPEG": ("image/jpeg", ".jpg"),
    "PNG": ("image/png", ".png"),
    "WEBP": ("image/webp", ".webp"),
}


class StorageAdapter(ABC):
    """Abstract persistent storage backend for evidence images."""

    @abstractmethod
    def save_bytes(self, relative_key: str, data: bytes) -> str:
        """Persist bytes at relative_key and return stored path/key."""

    @abstractmethod
    def read_bytes(self, relative_key: str) -> bytes:
        """Read bytes for authorized delivery."""

    @abstractmethod
    def delete(self, relative_key: str) -> None:
        """Remove file if present."""


class LocalStorageAdapter(StorageAdapter):
    """Local filesystem storage adapter rooted strictly under UPLOAD_DIRECTORY."""

    def __init__(self, base_dir: Path | None = None) -> None:
        self.base_dir = (base_dir or get_settings().upload_dir).resolve()
        self.base_dir.mkdir(parents=True, exist_ok=True)

    def _safe_resolve(self, relative_key: str) -> Path:
        candidate = (self.base_dir / relative_key).resolve()
        if self.base_dir not in candidate.parents and candidate != self.base_dir:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid storage key.",
            )
        return candidate

    def save_bytes(self, relative_key: str, data: bytes) -> str:
        target = self._safe_resolve(relative_key)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
        return relative_key

    def read_bytes(self, relative_key: str) -> bytes:
        target = self._safe_resolve(relative_key)
        if not target.exists():
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Evidence file not found.")
        return target.read_bytes()

    def delete(self, relative_key: str) -> None:
        target = self._safe_resolve(relative_key)
        if target.exists():
            target.unlink()


def get_storage_adapter() -> StorageAdapter:
    """Return configured storage adapter (local disk in development)."""
    return LocalStorageAdapter()


async def process_and_store_evidence_image(
    upload: UploadFile,
    *,
    ngo_id: int,
    activity_id: int,
    storage: StorageAdapter | None = None,
) -> tuple[str, str, str, int]:
    """Validate uploaded image, strip EXIF/GPS metadata via Pillow re-encoding, and save securely.

    Returns (original_sanitized_filename, storage_key, mime_type, file_size_bytes).
    """
    settings = get_settings()
    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024

    raw_bytes = await upload.read(max_bytes + 1)
    if not raw_bytes:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded file is empty.")
    if len(raw_bytes) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"Evidence file exceeds {settings.MAX_UPLOAD_SIZE_MB} MB size limit.",
        )

    try:
        with Image.open(BytesIO(raw_bytes)) as img:
            img_format = (img.format or "").upper()
            if img_format not in ALLOWED_IMAGE_FORMATS:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Unsupported image format. Allowed formats: JPEG, PNG, WEBP.",
                )
            mime_type, ext = ALLOWED_IMAGE_FORMATS[img_format]
            # Apply EXIF orientation and reconstruct clean pixel buffer without EXIF/GPS metadata
            normalized = ImageOps.exif_transpose(img)
            if img_format == "JPEG" and normalized.mode not in ("RGB", "L"):
                normalized = normalized.convert("RGB")
            clean_buffer = BytesIO()
            normalized.save(clean_buffer, format=img_format, quality=88 if img_format in ("JPEG", "WEBP") else None)
            clean_bytes = clean_buffer.getvalue()
    except HTTPException:
        raise
    except (UnidentifiedImageError, OSError) as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or corrupted image file.",
        ) from exc

    safe_key = f"ngo_{ngo_id}/activity_{activity_id}/{uuid.uuid4().hex}{ext}"
    adapter = storage or get_storage_adapter()
    adapter.save_bytes(safe_key, clean_bytes)

    orig_name = Path(upload.filename or f"evidence{ext}").name[:200]
    return orig_name, safe_key, mime_type, len(clean_bytes)
