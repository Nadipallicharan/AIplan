"""Smart notes generator service supporting PDF uploads, Groq generation, RAG indexing, and PDF export."""

from __future__ import annotations

import uuid
from typing import Any, Optional

from app.ai.groq_client import GroqClient, get_groq_client
from app.core.exceptions import ValidationError
from app.database.supabase_client import SupabaseManager, get_supabase_manager
from app.database.repositories.collections import NotesRepository
from app.guardrails.rule_engine import GuardrailEngine, get_guardrail_engine
from app.rag.document_loader import extract_pdf_pages
from app.rag.rag_service import RAGService
from app.services.pdf_exporter import build_notes_pdf


class NotesService:
    def __init__(
        self,
        db: Optional[SupabaseManager] = None,
        groq: Optional[GroqClient] = None,
        guardrails: Optional[GuardrailEngine] = None,
        rag: Optional[RAGService] = None,
    ) -> None:
        self.db = db or get_supabase_manager()
        self.repo = NotesRepository(self.db)
        self.groq = groq or get_groq_client()
        self.guardrails = guardrails or get_guardrail_engine(self.groq)
        self.rag = rag

    def upload_document(
        self,
        owner_id: str,
        filename: str,
        content: bytes,
        sha256: str,
        subject: str = "General",
        title: Optional[str] = None,
        index_for_rag: bool = True,
    ) -> dict[str, Any]:
        doc_id = str(uuid.uuid4())
        storage_path = f"users/{owner_id}/notes/{doc_id}_{filename}"
        extracted = extract_pdf_pages(content)

        self.db.upload_bytes(
            storage_path=storage_path,
            content=content,
            content_type="application/pdf",
            metadata={"owner_id": owner_id, "sha256": sha256},
        )

        rag_stats: dict[str, Any] = {}
        if index_for_rag and self.rag is not None:
            indexed = self.rag.index_pages(owner_id, doc_id, extracted.pages)
            rag_stats = {"chunks_indexed": indexed}

        record = self.repo.create(
            {
                "owner_id": owner_id,
                "title": title or filename,
                "subject": subject,
                "filename": filename,
                "storage_path": storage_path,
                "sha256": sha256,
                "total_pages": extracted.total_pages,
                "ocr_pages": extracted.ocr_pages,
                "extracted_text": extracted.full_text[:100000],
                "injections_removed": extracted.sanitized_injections_removed,
                "rag_indexed": bool(rag_stats.get("chunks_indexed")), "chunks_indexed": rag_stats.get("chunks_indexed",0),
                "status": "uploaded",
            },
            doc_id=doc_id,
        )
        return {k: v for k, v in record.items() if k != "extracted_text"}

    async def generate_notes(
        self,
        owner_id: str,
        title: str,
        subject: str,
        document_id: Optional[str] = None,
        source_text: Optional[str] = None,
        detail_level: str = "structured",
        include_revision_sheet: bool = True,
    ) -> dict[str, Any]:
        self.guardrails.enforce(f"Generate study notes for {subject}: {title}", user_id=owner_id, module="notes")

        text = source_text or ""
        if document_id:
            doc = self.repo.get_owned_or_404(document_id, owner_id)
            if not text:
                text = doc.get("extracted_text", "")

        if not text.strip():
            raise ValidationError("Provide either a valid document_id or source_text")

        safe_text, removed = self.guardrails.sanitize_document(text)
        generated = await self.groq.generate_notes(
            text=safe_text,
            title=title,
            subject=subject,
            detail_level=detail_level,
            include_revision_sheet=include_revision_sheet,
        )

        payload = {
            "owner_id": owner_id,
            "title": title,
            "subject": subject,
            "detail_level": detail_level,
            "source_document_id": document_id,
            "summary": self.guardrails.validate_output(str(generated.get("summary", ""))),
            "structured_notes": generated.get("structured_notes", []),
            "concise_notes": generated.get("concise_notes", []),
            "definitions": generated.get("definitions", []),
            "formulas": generated.get("formulas", []),
            "key_points": generated.get("key_points", []),
            "revision_sheet": generated.get("revision_sheet", []) if include_revision_sheet else [],
            "injections_removed": removed,
            "status": "generated",
        }
        return self.repo.create(payload)

    def list_notes(self, owner_id: str, limit: int = 20, cursor: Optional[str] = None) -> tuple[list[dict[str, Any]], Optional[str]]:
        items, next_cursor = self.repo.list_by_owner(owner_id, limit=limit, cursor=cursor)
        sanitized = [{k: v for k, v in item.items() if k != "extracted_text"} for item in items]
        return sanitized, next_cursor

    def get_note(self, owner_id: str, note_id: str) -> dict[str, Any]:
        record = self.repo.get_owned_or_404(note_id, owner_id)
        return {k: v for k, v in record.items() if k != "extracted_text"}

    def export_note_pdf(self, owner_id: str, note_id: str) -> tuple[str, bytes]:
        note = self.repo.get_owned_or_404(note_id, owner_id)
        pdf_bytes = build_notes_pdf(note)
        safe_title = "".join(c if c.isalnum() or c in "-_" else "_" for c in note.get("title", "notes"))[:60]
        return f"{safe_title}.pdf", pdf_bytes

    def delete_note(self, owner_id: str, note_id: str) -> dict[str, Any]:
        note = self.repo.get_owned_or_404(note_id, owner_id)
        if note.get("storage_path"):
            try:
                self.db.delete_file(note["storage_path"])
            except Exception:
                pass
        if self.rag is not None:
            self.rag.delete_document_index(owner_id, note_id)
        self.repo.delete(note_id)
        return {"deleted": True, "id": note_id}

