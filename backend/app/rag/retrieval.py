"""Retrieval helper with context formatting and prompt-injection safety."""

from __future__ import annotations

from typing import Any, Optional

from app.guardrails.context_analyzer import sanitize_untrusted_document
from app.rag.embedding_service import EmbeddingService, get_embedding_service
from app.rag.vector_store import UserScopedFAISSStore


class Retriever:
    def __init__(
        self,
        vector_store: Optional[UserScopedFAISSStore] = None,
        embedding_service: Optional[EmbeddingService] = None,
    ) -> None:
        self.vector_store = vector_store or UserScopedFAISSStore()
        self.embedding_service = embedding_service or get_embedding_service()

    def retrieve(
        self,
        owner_id: str,
        query: str,
        top_k: int = 5,
        document_ids: Optional[list[str]] = None,
        min_score: float = 0.15,
    ) -> list[dict[str, Any]]:
        query_vec = self.embedding_service.embed_query(query)
        raw_hits = self.vector_store.search(
            owner_id=owner_id,
            query_vector=query_vec,
            top_k=top_k,
            document_ids=document_ids,
        )
        results: list[dict[str, Any]] = []
        for hit in raw_hits:
            if hit.get("score", 0.0) < min_score:
                continue
            safe_text, _ = sanitize_untrusted_document(hit.get("text", ""))
            results.append({**hit, "text": safe_text})
        return results

    @staticmethod
    def format_context(hits: list[dict[str, Any]]) -> str:
        if not hits:
            return "No relevant excerpts were found in the uploaded documents."
        blocks = []
        for idx, hit in enumerate(hits, start=1):
            blocks.append(
                f"[Source {idx} | Document: {hit['document_id']} | Page: {hit['page_number']} | Score: {hit['score']}]\n"
                f"{hit['text']}"
            )
        return "\n\n---\n\n".join(blocks)
