"""High-level RAG service coordinating indexing, deletion, guardrails, and grounded answers."""

from __future__ import annotations

from typing import Any, Optional

from app.ai.groq_client import GroqClient, get_groq_client
from app.guardrails.rule_engine import GuardrailEngine, get_guardrail_engine
from app.rag.document_loader import ExtractedPage, extract_pdf_pages
from app.rag.embedding_service import EmbeddingService, get_embedding_service
from app.rag.retrieval import Retriever
from app.rag.text_chunker import chunk_pages
from app.rag.vector_store import UserScopedFAISSStore


class RAGService:
    """User-isolated Retrieval-Augmented Generation tutor engine."""

    def __init__(
        self,
        vector_store: Optional[UserScopedFAISSStore] = None,
        embedding_service: Optional[EmbeddingService] = None,
        groq_client: Optional[GroqClient] = None,
        guardrail_engine: Optional[GuardrailEngine] = None,
    ) -> None:
        self.vector_store = vector_store or UserScopedFAISSStore()
        self.embedding_service = embedding_service or get_embedding_service()
        self.retriever = Retriever(self.vector_store, self.embedding_service)
        self.groq = groq_client or get_groq_client()
        self.guardrails = guardrail_engine or get_guardrail_engine(self.groq)

    def index_pdf(self, owner_id: str, document_id: str, pdf_bytes: bytes) -> dict[str, Any]:
        extracted = extract_pdf_pages(pdf_bytes)
        chunks = chunk_pages(extracted.pages, document_id=document_id, owner_id=owner_id)
        if not chunks:
            return {
                "document_id": document_id,
                "chunks_indexed": 0,
                "total_pages": extracted.total_pages,
                "ocr_pages": extracted.ocr_pages,
                "injections_removed": extracted.sanitized_injections_removed,
            }
        embeddings = self.embedding_service.embed_texts([c.text for c in chunks])
        indexed = self.vector_store.upsert_document(owner_id, document_id, chunks, embeddings)
        return {
            "document_id": document_id,
            "chunks_indexed": indexed,
            "total_pages": extracted.total_pages,
            "ocr_pages": extracted.ocr_pages,
            "injections_removed": extracted.sanitized_injections_removed,
        }

    def index_pages(self, owner_id: str, document_id: str, pages: list[ExtractedPage]) -> int:
        chunks = chunk_pages(pages, document_id=document_id, owner_id=owner_id)
        if not chunks:
            return 0
        embeddings = self.embedding_service.embed_texts([c.text for c in chunks])
        return self.vector_store.upsert_document(owner_id, document_id, chunks, embeddings)

    def delete_document_index(self, owner_id: str, document_id: str) -> int:
        return self.vector_store.delete_document(owner_id, document_id)

    async def answer_question(
        self,
        owner_id: str,
        question: str,
        document_ids: Optional[list[str]] = None,
        subject: Optional[str] = None,
        knowledge_level: str = "intermediate",
        history: Optional[list[dict[str, str]]] = None,
        use_rag: bool = True,
        top_k: int = 5,
        teaching: str = "",
        emit=None,
    ) -> dict[str, Any]:
        history_texts = [h.get("content", "") for h in (history or []) if h.get("role") == "user"]
        decision = await self.guardrails.evaluate_with_llm_fallback(
            message=question,
            user_id=owner_id,
            module="tutor",
            conversation_history=history_texts,
        )
        if not decision.allowed:
            return {
                "allowed": False,
                "status": decision.action.value,
                "category": decision.label.value,
                "answer": decision.message,
                "sources": [],
                "found_in_documents": False,
            }

        sources: list[dict[str, Any]] = []
        context = ""
        if use_rag:
            hits = self.retriever.retrieve(
                owner_id=owner_id,
                query=question,
                top_k=top_k,
                document_ids=document_ids,
            )
            context = self.retriever.format_context(hits)
            sources = [
                {
                    "document_id": h["document_id"],
                    "page_number": h["page_number"],
                    "score": h["score"],
                    "excerpt": h["text"][:220],
                }
                for h in hits
            ]

        if not sources and "Only use selected documents." in teaching:
            return {"allowed": True, "status": "ALLOW", "category": "EDUCATIONAL",
                    "answer": "I could not find a matching passage. Select an indexed PDF or try a different topic.",
                    "sources": [], "found_in_documents": False}

        sent = 0
        async def checked(text: str):
            nonlocal sent
            # Retain a suffix for partial sensitive strings across token boundaries.
            end = text.rfind(" ", 0, max(0, len(text)-64))
            if end > sent and self.guardrails.validate_output(text) == text:
                await emit(text[sent:end])
                sent = end

        raw_answer = await self.groq.generate_tutor_response(
            question=question,
            context=context,
            subject=subject,
            knowledge_level=knowledge_level,
            history=history,
            teaching=teaching, emit=checked if emit else None,
        )
        safe_answer = self.guardrails.validate_output(raw_answer)

        return {
            "allowed": True,
            "status": "ALLOW",
            "category": decision.label.value,
            "answer": safe_answer,
            "sources": sources,
            "found_in_documents": len(sources) > 0,
        }
