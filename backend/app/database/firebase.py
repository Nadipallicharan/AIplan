"""Firebase Admin SDK initialization, Firestore access, Storage, and Auth verification."""

from __future__ import annotations

import os
from typing import Any, Optional

import firebase_admin
from firebase_admin import auth as firebase_auth
from firebase_admin import credentials, firestore, storage
from google.api_core import exceptions as google_exceptions

from app.core.config import Settings, get_settings
from app.core.exceptions import (
    AuthenticationError,
    AuthorizationError,
    ConfigurationError,
    ExternalServiceError,
    NotFoundError,
)
from app.core.logging import get_logger

logger = get_logger(__name__)


class FirebaseManager:
    """Manages Firebase Admin SDK lifecycle, Firestore, Storage, and ID token verification."""

    def __init__(self, settings: Optional[Settings] = None) -> None:
        self._settings = settings or get_settings()
        self._app: Optional[firebase_admin.App] = None
        self._db: Optional[Any] = None
        self._bucket: Optional[Any] = None

    @property
    def is_initialized(self) -> bool:
        return self._app is not None

    def initialize(self) -> None:
        """Initialize Firebase Admin SDK using service account JSON or ADC."""
        if self._app is not None:
            return

        if firebase_admin._apps:
            self._app = firebase_admin.get_app()
            logger.info("Reused existing Firebase Admin app instance")
            return

        cred_path = self._settings.google_application_credentials.strip()
        options: dict[str, Any] = {}
        if self._settings.firebase_project_id:
            options["projectId"] = self._settings.firebase_project_id
        if self._settings.firebase_storage_bucket:
            options["storageBucket"] = self._settings.firebase_storage_bucket

        try:
            if cred_path:
                if not os.path.exists(cred_path):
                    raise ConfigurationError(
                        "Firebase credentials file does not exist",
                        details="Check GOOGLE_APPLICATION_CREDENTIALS in your environment.",
                    )
                cred = credentials.Certificate(cred_path)
            else:
                cred = credentials.ApplicationDefault()

            self._app = firebase_admin.initialize_app(cred, options or None)
            logger.info("Firebase Admin SDK initialized successfully")
        except ConfigurationError:
            raise
        except Exception as exc:
            logger.error("Failed to initialize Firebase Admin SDK: %s", exc)
            raise ConfigurationError(
                "Firebase Admin SDK is not properly configured",
                details="Set GOOGLE_APPLICATION_CREDENTIALS or configure Application Default Credentials.",
            ) from exc

    def ensure_initialized(self) -> None:
        if self._app is None:
            self.initialize()

    def get_firestore(self) -> Any:
        """Return Firestore client instance."""
        self.ensure_initialized()
        if self._db is None:
            try:
                self._db = firestore.client(app=self._app)
            except Exception as exc:
                logger.error("Failed to initialize Firestore client: %s", exc)
                raise ExternalServiceError("Unable to connect to Firestore") from exc
        return self._db

    def get_bucket(self) -> Any:
        """Return Firebase Storage bucket instance."""
        self.ensure_initialized()
        if not self._settings.firebase_storage_bucket:
            raise ConfigurationError(
                "Firebase Storage bucket is not configured",
                details="Set FIREBASE_STORAGE_BUCKET in your environment.",
            )
        if self._bucket is None:
            try:
                self._bucket = storage.bucket(
                    name=self._settings.firebase_storage_bucket,
                    app=self._app,
                )
            except Exception as exc:
                logger.error("Failed to access Firebase Storage bucket: %s", exc)
                raise ExternalServiceError("Unable to access Firebase Storage") from exc
        return self._bucket

    def verify_id_token(self, id_token: str, check_revoked: bool = False) -> dict[str, Any]:
        """Verify a Firebase ID token and return decoded claims."""
        if not id_token or not id_token.strip():
            raise AuthenticationError("Missing authentication token")

        self.ensure_initialized()
        try:
            decoded = firebase_auth.verify_id_token(
                id_token.strip(),
                app=self._app,
                check_revoked=check_revoked,
            )
            return decoded
        except firebase_auth.ExpiredIdTokenError as exc:
            raise AuthenticationError("Authentication token has expired", details="TOKEN_EXPIRED") from exc
        except firebase_auth.RevokedIdTokenError as exc:
            raise AuthenticationError("Authentication token has been revoked", details="TOKEN_REVOKED") from exc
        except firebase_auth.InvalidIdTokenError as exc:
            logger.warning("Invalid Firebase ID token: %s", exc)
            raise AuthenticationError("Invalid authentication token", details="TOKEN_INVALID") from exc
        except ConfigurationError:
            raise
        except Exception as exc:
            logger.warning("Firebase token verification failed: %s", exc)
            raise AuthenticationError("Unable to verify authentication token") from exc

    def get_document(self, collection: str, doc_id: str) -> dict[str, Any]:
        """Read a single Firestore document and raise NotFoundError if missing."""
        try:
            db = self.get_firestore()
            snapshot = db.collection(collection).document(doc_id).get()
            if not snapshot.exists:
                raise NotFoundError(f"{collection} document not found")
            data = snapshot.to_dict() or {}
            data["id"] = snapshot.id
            return data
        except NotFoundError:
            raise
        except google_exceptions.PermissionDenied as exc:
            raise AuthorizationError("Firestore permission denied") from exc
        except Exception as exc:
            logger.error("Firestore read error (%s/%s): %s", collection, doc_id, exc)
            raise ExternalServiceError("Failed to read document from Firestore") from exc

    def set_document(
        self,
        collection: str,
        doc_id: str,
        data: dict[str, Any],
        merge: bool = False,
    ) -> dict[str, Any]:
        """Write a Firestore document by ID."""
        try:
            db = self.get_firestore()
            db.collection(collection).document(doc_id).set(data, merge=merge)
            result = dict(data)
            result["id"] = doc_id
            return result
        except google_exceptions.PermissionDenied as exc:
            raise AuthorizationError("Firestore permission denied") from exc
        except Exception as exc:
            logger.error("Firestore write error (%s/%s): %s", collection, doc_id, exc)
            raise ExternalServiceError("Failed to write document to Firestore") from exc

    def upload_bytes(
        self,
        storage_path: str,
        content: bytes,
        content_type: str = "application/pdf",
        metadata: Optional[dict[str, str]] = None,
    ) -> str:
        """Upload raw bytes to Firebase Storage and return the storage path."""
        try:
            bucket = self.get_bucket()
            blob = bucket.blob(storage_path)
            if metadata:
                blob.metadata = metadata
            blob.upload_from_string(content, content_type=content_type)
            return storage_path
        except ConfigurationError:
            raise
        except Exception as exc:
            logger.error("Firebase Storage upload failed (%s): %s", storage_path, exc)
            raise ExternalServiceError("Failed to upload file to Firebase Storage") from exc

    def download_bytes(self, storage_path: str) -> bytes:
        """Download raw bytes from Firebase Storage."""
        try:
            bucket = self.get_bucket()
            blob = bucket.blob(storage_path)
            if not blob.exists():
                raise NotFoundError("Stored file was not found")
            return blob.download_as_bytes()
        except (NotFoundError, ConfigurationError):
            raise
        except Exception as exc:
            logger.error("Firebase Storage download failed (%s): %s", storage_path, exc)
            raise ExternalServiceError("Failed to download file from Firebase Storage") from exc

    def delete_file(self, storage_path: str) -> bool:
        """Delete a file from Firebase Storage if it exists."""
        try:
            bucket = self.get_bucket()
            blob = bucket.blob(storage_path)
            if blob.exists():
                blob.delete()
                return True
            return False
        except ConfigurationError:
            raise
        except Exception as exc:
            logger.error("Firebase Storage delete failed (%s): %s", storage_path, exc)
            raise ExternalServiceError("Failed to delete file from Firebase Storage") from exc


_firebase_manager: Optional[FirebaseManager] = None


def get_firebase_manager() -> FirebaseManager:
    """Return process-wide FirebaseManager singleton."""
    global _firebase_manager
    if _firebase_manager is None:
        _firebase_manager = FirebaseManager()
    return _firebase_manager
