"""Local Sentence Transformers embedding service (no paid embedding API required)."""

from __future__ import annotations

from typing import Optional

import numpy as np

from app.core.config import get_settings
from app.core.logging import get_logger

logger = get_logger(__name__)


class EmbeddingService:
    """Lazily loads a local SentenceTransformer model for dense text embeddings."""

    def __init__(self, model_name: Optional[str] = None) -> None:
        self.model_name = model_name or get_settings().embedding_model
        self._model = None

    def _load(self):
        if self._model is None:
            from sentence_transformers import SentenceTransformer

            logger.info("Loading local embedding model: %s", self.model_name)
            self._model = SentenceTransformer(self.model_name)
        return self._model

    def embed_texts(self, texts: list[str]) -> np.ndarray:
        """Encode texts into L2-normalized float32 embeddings."""
        if not texts:
            return np.empty((0, 0), dtype="float32")
        model = self._load()
        vectors = model.encode(
            texts,
            convert_to_numpy=True,
            normalize_embeddings=True,
            show_progress_bar=False,
        )
        return np.asarray(vectors, dtype="float32")

    def embed_query(self, query: str) -> np.ndarray:
        return self.embed_texts([query])


_embedding_service: Optional[EmbeddingService] = None


def get_embedding_service() -> EmbeddingService:
    global _embedding_service
    if _embedding_service is None:
        _embedding_service = EmbeddingService()
    return _embedding_service
