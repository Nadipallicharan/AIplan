"""Persistent per-user FAISS vector store abstraction preventing cross-user retrieval."""

from __future__ import annotations

import json
import threading
from pathlib import Path
from typing import Any, Optional, Protocol

import numpy as np

from app.core.config import get_settings
from app.core.logging import get_logger
from app.rag.text_chunker import TextChunk

logger = get_logger(__name__)


class VectorStoreInterface(Protocol):
    """Abstraction enabling future migration to a managed vector database."""

    def upsert_document(self, owner_id: str, document_id: str, chunks: list[TextChunk], embeddings: np.ndarray) -> int: ...
    def delete_document(self, owner_id: str, document_id: str) -> int: ...
    def search(self, owner_id: str, query_vector: np.ndarray, top_k: int = 5, document_ids: Optional[list[str]] = None) -> list[dict[str, Any]]: ...


class UserScopedFAISSStore:
    """Stores an isolated FAISS index + JSON metadata per authenticated user on disk."""

    def __init__(self, base_dir: Optional[str] = None) -> None:
        self._base_dir = Path(base_dir or get_settings().faiss_index_dir)
        self._base_dir.mkdir(parents=True, exist_ok=True)
        self._lock = threading.Lock()

    def _safe_user_dir(self, owner_id: str) -> Path:
        safe_id = "".join(c for c in owner_id if c.isalnum() or c in {"-", "_"})
        if not safe_id:
            raise ValueError("Invalid owner_id for vector store namespace")
        user_dir = self._base_dir / safe_id
        user_dir.mkdir(parents=True, exist_ok=True)
        return user_dir

    def _paths(self, owner_id: str) -> tuple[Path, Path, Path]:
        d = self._safe_user_dir(owner_id)
        return d / "index.faiss", d / "metadata.json", d / "vectors.npy"

    def _load_state(self, owner_id: str) -> tuple[list[dict[str, Any]], np.ndarray]:
        _, meta_path, vec_path = self._paths(owner_id)
        if not meta_path.exists() or not vec_path.exists():
            return [], np.empty((0, 0), dtype="float32")
        metadata = json.loads(meta_path.read_text(encoding="utf-8"))
        vectors = np.load(vec_path).astype("float32")
        return metadata, vectors

    def _save_state(self, owner_id: str, metadata: list[dict[str, Any]], vectors: np.ndarray) -> None:
        import faiss

        index_path, meta_path, vec_path = self._paths(owner_id)
        meta_path.write_text(json.dumps(metadata, ensure_ascii=False), encoding="utf-8")

        if len(metadata) == 0 or vectors.size == 0:
            if index_path.exists():
                index_path.unlink()
            if vec_path.exists():
                vec_path.unlink()
            return

        vecs = np.asarray(vectors, dtype="float32")
        np.save(vec_path, vecs)
        dim = vecs.shape[1]
        index = faiss.IndexFlatIP(dim)  # Cosine similarity on L2-normalized vectors
        index.add(vecs)
        faiss.write_index(index, str(index_path))

    def upsert_document(
        self,
        owner_id: str,
        document_id: str,
        chunks: list[TextChunk],
        embeddings: np.ndarray,
    ) -> int:
        """Index or re-index a document strictly inside the owner's namespace."""
        if len(chunks) != len(embeddings):
            raise ValueError("Number of chunks must match number of embeddings")
        if len(chunks) == 0:
            return 0

        new_meta = [
            {
                "chunk_id": c.chunk_id,
                "document_id": c.document_id,
                "owner_id": owner_id,
                "page_number": c.page_number,
                "chunk_index": c.chunk_index,
                "text": c.text,
            }
            for c in chunks
        ]
        new_vecs = np.asarray(embeddings, dtype="float32")

        with self._lock:
            existing_meta, existing_vecs = self._load_state(owner_id)
            keep_indices = [i for i, m in enumerate(existing_meta) if m.get("document_id") != document_id]

            if keep_indices and existing_vecs.size > 0:
                kept_meta = [existing_meta[i] for i in keep_indices]
                kept_vecs = existing_vecs[keep_indices]
                merged_meta = kept_meta + new_meta
                merged_vecs = np.vstack([kept_vecs, new_vecs])
            else:
                merged_meta = new_meta
                merged_vecs = new_vecs

            self._save_state(owner_id, merged_meta, merged_vecs)

        logger.info("Indexed %s chunks for doc=%s", len(chunks), document_id)
        return len(chunks)

    def delete_document(self, owner_id: str, document_id: str) -> int:
        """Remove all chunks belonging to a document inside the owner's namespace."""
        with self._lock:
            existing_meta, existing_vecs = self._load_state(owner_id)
            if not existing_meta:
                return 0
            keep_indices = [i for i, m in enumerate(existing_meta) if m.get("document_id") != document_id]
            removed = len(existing_meta) - len(keep_indices)
            if removed == 0:
                return 0
            kept_meta = [existing_meta[i] for i in keep_indices]
            kept_vecs = existing_vecs[keep_indices] if keep_indices else np.empty((0, 0), dtype="float32")
            self._save_state(owner_id, kept_meta, kept_vecs)
            return removed

    def search(
        self,
        owner_id: str,
        query_vector: np.ndarray,
        top_k: int = 5,
        document_ids: Optional[list[str]] = None,
    ) -> list[dict[str, Any]]:
        """Retrieve top-k chunks strictly from the authenticated owner's index."""
        import faiss

        index_path, meta_path, _ = self._paths(owner_id)
        if not index_path.exists() or not meta_path.exists():
            return []

        with self._lock:
            index = faiss.read_index(str(index_path))
            metadata = json.loads(meta_path.read_text(encoding="utf-8"))

        if not metadata or index.ntotal == 0:
            return []

        qv = np.asarray(query_vector, dtype="float32")
        if qv.ndim == 1:
            qv = qv.reshape(1, -1)

        search_k = min(index.ntotal, max(top_k * 3, top_k))
        scores, indices = index.search(qv, search_k)
        allowed_docs = set(document_ids) if document_ids else None

        results: list[dict[str, Any]] = []
        for score, idx in zip(scores[0], indices[0]):
            if idx < 0 or idx >= len(metadata):
                continue
            item = metadata[idx]
            # Defense-in-depth owner verification
            if item.get("owner_id") != owner_id:
                continue
            if allowed_docs is not None and item.get("document_id") not in allowed_docs:
                continue
            results.append({**item, "score": round(float(score), 4)})
            if len(results) >= top_k:
                break
        return results
