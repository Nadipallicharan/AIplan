"""Centralized application configuration loaded from environment variables."""

from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


BACKEND_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    """Application settings sourced from environment variables or .env file."""

    model_config = SettingsConfigDict(
        env_file=str(BACKEND_ROOT / ".env"),
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # Application
    app_name: str = Field(default="StudyMind AI")
    app_env: str = Field(default="development")
    debug: bool = Field(default=False)
    api_v1_prefix: str = Field(default="/api/v1")

    # Groq LLM
    groq_api_key: str = Field(default="")
    groq_model: str = Field(default="")
    groq_timeout: int = Field(default=30, ge=5, le=120)
    groq_max_retries: int = Field(default=2, ge=0, le=5)

    # Firebase (Authentication only)
    firebase_project_id: str = Field(default="")
    firebase_storage_bucket: str = Field(default="")
    google_application_credentials: str = Field(default="")

    # Supabase (Postgres database + Storage)
    supabase_url: str = Field(default="")
    supabase_service_role_key: str = Field(default="")
    supabase_storage_bucket: str = Field(default="studymind-files")

    # Security & Uploads
    max_upload_size_mb: int = Field(default=20, ge=1, le=100)
    allowed_upload_extensions: str = Field(default="pdf")
    cors_origins: str = Field(default="http://localhost:5173,http://localhost:3000")
    rate_limit_per_minute: int = Field(default=60, ge=10, le=1000)
    ai_rate_limit_per_minute: int = Field(default=20, ge=5, le=200)
    max_message_length: int = Field(default=4000, ge=100, le=20000)

    # RAG & ML
    embedding_model: str = Field(default="all-MiniLM-L6-v2")
    faiss_index_dir: str = Field(default=str(BACKEND_ROOT / "data" / "faiss_indexes"))
    intent_model_path: str = Field(default=str(BACKEND_ROOT / "models" / "intent_classifier.joblib"))
    performance_model_path: str = Field(default=str(BACKEND_ROOT / "models" / "performance_regressor.joblib"))

    # Judge0 isolated code execution
    judge0_base_url: str = Field(default="")
    judge0_api_key: str = Field(default="")
    judge0_api_host: str = Field(default="")
    judge0_timeout: int = Field(default=15, ge=3, le=60)

    # Optional trusted search provider for learning resources
    search_provider: str = Field(default="")
    search_api_key: str = Field(default="")

    # OCR
    tesseract_cmd: str = Field(default="")

    # Background worker
    worker_poll_interval_seconds: int = Field(default=5, ge=1, le=300)
    worker_max_retries: int = Field(default=3, ge=0, le=10)

    @field_validator("api_v1_prefix")
    @classmethod
    def normalize_prefix(cls, value: str) -> str:
        prefix = value.strip()
        if not prefix.startswith("/"):
            prefix = f"/{prefix}"
        return prefix.rstrip("/")

    @property
    def cors_origin_list(self) -> List[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def allowed_extension_set(self) -> set[str]:
        return {
            ext.strip().lower().lstrip(".")
            for ext in self.allowed_upload_extensions.split(",")
            if ext.strip()
        }

    @property
    def max_upload_size_bytes(self) -> int:
        return self.max_upload_size_mb * 1024 * 1024

    @property
    def is_production(self) -> bool:
        return self.app_env.lower() == "production"


@lru_cache
def get_settings() -> Settings:
    """Return cached settings singleton."""
    return Settings()
