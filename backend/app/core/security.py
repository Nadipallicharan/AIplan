"""Authentication, authorization, and file validation helpers."""

from __future__ import annotations

import hashlib
import re
from pathlib import Path
from typing import Any, Optional

from fastapi import Depends, HTTPException, Request, UploadFile
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, Field

from app.core.config import Settings, get_settings
from app.core.exceptions import AuthenticationError, AuthorizationError, ValidationError
from app.database.firebase import FirebaseManager, get_firebase_manager

bearer_scheme = HTTPBearer(auto_error=False)

PDF_MAGIC_BYTES = b"%PDF-"
SAFE_FILENAME_RE = re.compile(r"[^a-zA-Z0-9._-]+")


class AuthenticatedUser(BaseModel):
    """Represents a verified Firebase authenticated user."""

    uid: str
    email: Optional[str] = None
    name: Optional[str] = None
    email_verified: bool = False
    role: str = Field(default="student")
    claims: dict[str, Any] = Field(default_factory=dict)


def extract_bearer_token(
    credentials: Optional[HTTPAuthorizationCredentials],
) -> str:
    if credentials is None or credentials.scheme.lower() != "bearer" or not credentials.credentials:
        raise AuthenticationError("Missing or invalid Authorization Bearer token")
    return credentials.credentials


async def get_current_user(
    request: Request,
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    firebase: FirebaseManager = Depends(get_firebase_manager),
) -> AuthenticatedUser:
    """Verify Firebase ID token from Authorization header and return AuthenticatedUser."""
    token = extract_bearer_token(credentials)
    decoded = firebase.verify_id_token(token)
    uid = decoded.get("uid") or decoded.get("sub")
    if not uid:
        raise AuthenticationError("Token did not contain a valid user identifier")

    role = str(decoded.get("role", "student"))
    user = AuthenticatedUser(
        uid=uid,
        email=decoded.get("email"),
        name=decoded.get("name"),
        email_verified=bool(decoded.get("email_verified", False)),
        role=role,
        claims={k: v for k, v in decoded.items() if k in {"role", "admin", "moderator"}},
    )
    request.state.user_uid = uid
    return user


def require_roles(*allowed_roles: str):
    """Dependency factory enforcing role-based authorization."""

    async def _check_role(user: AuthenticatedUser = Depends(get_current_user)) -> AuthenticatedUser:
        if user.role not in allowed_roles and not user.claims.get("admin"):
            raise AuthorizationError("Insufficient role permissions for this operation")
        return user

    return _check_role


def assert_owner(resource: dict[str, Any], user_uid: str, owner_field: str = "owner_id") -> None:
    """Ensure the authenticated user owns the target resource."""
    owner_id = resource.get(owner_field)
    if not owner_id or owner_id != user_uid:
        raise AuthorizationError("You do not have access to this resource")


def sanitize_filename(filename: str) -> str:
    """Sanitize uploaded filename to prevent path traversal and invalid characters."""
    base = Path(filename or "upload.pdf").name
    cleaned = SAFE_FILENAME_RE.sub("_", base).strip("._")
    if not cleaned:
        cleaned = "document.pdf"
    return cleaned[:120]


async def validate_pdf_upload(
    file: UploadFile,
    settings: Optional[Settings] = None,
) -> tuple[str, bytes, str]:
    """Validate uploaded PDF extension, content-type, size, and magic header.

    Returns (sanitized_filename, raw_bytes, sha256_hex).
    """
    cfg = settings or get_settings()
    if not file or not file.filename:
        raise ValidationError("No file provided")

    safe_name = sanitize_filename(file.filename)
    ext = Path(safe_name).suffix.lower().lstrip(".")
    from app.core.study_files import TEXT, OFFICE, MEDIA, normalize
    if ext not in TEXT | set(OFFICE) | MEDIA | ({"pdf"} & cfg.allowed_extension_set):
        raise ValidationError("Unsupported file type. Try PDF, DOCX, PPTX, XLSX or UTF-8 text.")

    content_type = (file.content_type or "").lower()
    if ext=="pdf" and content_type and content_type not in {"application/pdf", "application/octet-stream"}:
        raise ValidationError("Invalid file content type; expected application/pdf")

    # Read up to limit + 1 to avoid unbounded memory reads
    max_bytes = cfg.max_upload_size_bytes
    content = await file.read(max_bytes + 1)
    if len(content) == 0:
        raise ValidationError("Uploaded file is empty")
    if len(content) > max_bytes:
        raise ValidationError(f"Uploaded file exceeds maximum size of {cfg.max_upload_size_mb} MB")

    if ext == "pdf" and not content.startswith(PDF_MAGIC_BYTES):
        raise ValidationError("File content is not a valid PDF document")

    if ext != "pdf":
        import asyncio
        content = await asyncio.to_thread(normalize,content,ext,cfg)
        if len(content)>max_bytes:
            raise ValidationError("Converted file exceeds the upload limit. Try a smaller section.")
        safe_name += ".pdf"
    digest = hashlib.sha256(content).hexdigest()
    return safe_name, content, digest


def hash_identifier(value: str) -> str:
    """Return a short non-reversible SHA-256 hash for privacy-safe audit logging."""
    return hashlib.sha256(value.encode("utf-8")).hexdigest()[:16]
