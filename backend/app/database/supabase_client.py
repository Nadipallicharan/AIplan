"""Supabase Postgres database & private Storage client wrapper."""

from __future__ import annotations

from typing import Any, Optional

from app.core.config import Settings, get_settings
from app.core.exceptions import ConfigurationError, ExternalServiceError, NotFoundError
from app.core.logging import get_logger

logger = get_logger(__name__)


class SupabaseManager:
    """Manages Supabase client lifecycle for Postgres table queries and Storage files."""

    def __init__(self, settings: Optional[Settings] = None) -> None:
        self._settings = settings or get_settings()
        self._client: Optional[Any] = None

    @property
    def bucket_name(self) -> str:
        return self._settings.supabase_storage_bucket.strip() or "studymind-files"

    @property
    def is_configured(self) -> bool:
        return bool(
            self._settings.supabase_url.strip()
            and self._settings.supabase_service_role_key.strip()
        )

    def ensure_client(self) -> Any:
        if self._client is not None:
            return self._client
        if not self._settings.supabase_url.strip():
            raise ConfigurationError(
                "Supabase URL is not configured",
                details="Set SUPABASE_URL in your environment.",
            )
        if not self._settings.supabase_service_role_key.strip():
            raise ConfigurationError(
                "Supabase service role key is not configured",
                details="Set SUPABASE_SERVICE_ROLE_KEY in your environment.",
            )
        try:
            from supabase import create_client

            self._client = create_client(
                self._settings.supabase_url.strip(),
                self._settings.supabase_service_role_key.strip(),
            )
            logger.info("Supabase client initialized successfully")
            return self._client
        except Exception as exc:
            logger.error("Failed to initialize Supabase client: %s", exc)
            raise ConfigurationError(
                "Unable to initialize Supabase client",
                details="Check SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.",
            ) from exc

    def table(self, name: str) -> Any:
        return self.ensure_client().table(name)

    def upload_bytes(
        self,
        storage_path: str,
        content: bytes,
        content_type: str = "application/pdf",
        metadata: Optional[dict[str, str]] = None,
    ) -> str:
        """Upload raw bytes to the private Supabase Storage bucket."""
        client = self.ensure_client()
        try:
            file_options: dict[str, str] = {
                "content-type": content_type,
                "upsert": "true",
            }
            client.storage.from_(self.bucket_name).upload(
                path=storage_path,
                file=content,
                file_options=file_options,
            )
            return storage_path
        except Exception as exc:
            logger.error("Supabase Storage upload failed (%s): %s", storage_path, exc)
            raise ExternalServiceError("Failed to upload file to Supabase Storage") from exc

    def download_bytes(self, storage_path: str) -> bytes:
        """Download raw bytes from the private Supabase Storage bucket."""
        client = self.ensure_client()
        try:
            data = client.storage.from_(self.bucket_name).download(storage_path)
            if data is None:
                raise NotFoundError("Stored file was not found")
            return bytes(data)
        except NotFoundError:
            raise
        except Exception as exc:
            logger.error("Supabase Storage download failed (%s): %s", storage_path, exc)
            raise ExternalServiceError("Failed to download file from Supabase Storage") from exc

    def delete_file(self, storage_path: str) -> bool:
        """Delete a file from the private Supabase Storage bucket."""
        client = self.ensure_client()
        try:
            client.storage.from_(self.bucket_name).remove([storage_path])
            return True
        except Exception as exc:
            logger.error("Supabase Storage delete failed (%s): %s", storage_path, exc)
            raise ExternalServiceError("Failed to delete file from Supabase Storage") from exc


_supabase_manager: Optional[SupabaseManager] = None


def get_supabase_manager() -> SupabaseManager:
    """Return process-wide SupabaseManager singleton."""
    global _supabase_manager
    if _supabase_manager is None:
        _supabase_manager = SupabaseManager()
    return _supabase_manager
