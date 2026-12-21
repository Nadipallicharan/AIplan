"""Syllabus PDF upload, extraction, AI analysis, and review service."""

from __future__ import annotations

import uuid
from typing import Any, Optional

from app.ai.groq_client import GroqClient, get_groq_client
from app.core.exceptions import ValidationError
from app.database.supabase_client import SupabaseManager, get_supabase_manager
from app.database.repositories.collections import SyllabusRepository, TopicRepository
from app.guardrails.rule_engine import GuardrailEngine, get_guardrail_engine
from app.rag.document_loader import extract_pdf_pages
from app.rag.rag_service import RAGService
from app.schemas.semester import ExtractedSubject


class SyllabusService:
    def __init__(
        self,
        db: Optional[SupabaseManager] = None,
        groq: Optional[GroqClient] = None,
        guardrails: Optional[GuardrailEngine] = None,
        rag: Optional[RAGService] = None,
    ) -> None:
        self.db = db or get_supabase_manager()
        self.repo = SyllabusRepository(self.db)
        self.topics_repo = TopicRepository(self.db)
        self.groq = groq or get_groq_client()
        self.guardrails = guardrails or get_guardrail_engine(self.groq)
        self.rag = rag

    def upload_syllabus(
        self,
        owner_id: str,
        filename: str,
        content: bytes,
        sha256: str,
        title: Optional[str] = None,
        subject_hint: Optional[str] = None,
        index_for_rag: bool = False,
    ) -> dict[str, Any]:
        syllabus_id = str(uuid.uuid4())
        storage_path = f"users/{owner_id}/syllabuses/{syllabus_id}_{filename}"

        extracted = extract_pdf_pages(content)
        self.db.upload_bytes(
            storage_path=storage_path,
            content=content,
            content_type="application/pdf",
            metadata={"owner_id": owner_id, "sha256": sha256},
        )

        record = self.repo.create(
            {
                "owner_id": owner_id,
                "title": title or filename,
                "filename": filename,
                "storage_path": storage_path,
                "sha256": sha256,
                "subject_hint": subject_hint,
                "total_pages": extracted.total_pages,
                "ocr_pages": extracted.ocr_pages,
                "extracted_text": extracted.full_text[:100000],
                "injections_removed": extracted.sanitized_injections_removed,
                "subjects": [],
                "status": "uploaded",
            },
            doc_id=syllabus_id,
        )

        if index_for_rag and self.rag is not None:
            self.rag.index_pages(owner_id, syllabus_id, extracted.pages)

        return {k: v for k, v in record.items() if k != "extracted_text"}

    async def analyze_syllabus(
        self,
        owner_id: str,
        syllabus_id: Optional[str] = None,
        raw_text: Optional[str] = None,
        subject_hint: Optional[str] = None,
    ) -> dict[str, Any]:
        text_to_analyze = raw_text or ""
        target_id = syllabus_id
        existing: Optional[dict[str, Any]] = None

        if syllabus_id:
            existing = self.repo.get_owned_or_404(syllabus_id, owner_id)
            if not text_to_analyze:
                text_to_analyze = existing.get("extracted_text", "")
            subject_hint = subject_hint or existing.get("subject_hint")

        if not text_to_analyze.strip():
            raise ValidationError("Provide either a syllabus_id with extracted text or raw_text")

        safe_text, removed = self.guardrails.sanitize_document(text_to_analyze)
        if not safe_text.strip():
            raise ValidationError("Syllabus text contains no usable academic content")

        analysis = await self.groq.analyze_syllabus(safe_text, subject_hint=subject_hint)
        raw_subjects = analysis.get("subjects", [])
        validated_subjects = [ExtractedSubject.model_validate(s).model_dump() for s in raw_subjects]

        if target_id and existing is not None:
            updated = self.repo.update(
                target_id,
                {
                    "subjects": validated_subjects,
                    "analysis_notes": analysis.get("notes", ""),
                    "injections_removed": existing.get("injections_removed", 0) + removed,
                    "status": "analyzed",
                },
            )
            self._persist_topics(owner_id, target_id, validated_subjects)
            return {k: v for k, v in updated.items() if k != "extracted_text"}

        record = self.repo.create(
            {
                "owner_id": owner_id,
                "title": subject_hint or "Analyzed Syllabus",
                "filename": None,
                "storage_path": None,
                "subjects": validated_subjects,
                "analysis_notes": analysis.get("notes", ""),
                "injections_removed": removed,
                "status": "analyzed",
            }
        )
        self._persist_topics(owner_id, record["id"], validated_subjects)
        return record

    def _persist_topics(self, owner_id: str, syllabus_id: str, subjects: list[dict[str, Any]]) -> None:
        topic_records: list[dict[str, Any]] = []
        for subject in subjects:
            for unit in subject.get("units", []):
                for topic in unit.get("topics", []):
                    topic_records.append(
                        {
                            "owner_id": owner_id,
                            "syllabus_id": syllabus_id,
                            "subject": subject["name"],
                            "unit_number": unit["unit_number"],
                            "unit_title": unit["title"],
                            "name": topic["name"],
                            "difficulty": topic["difficulty"],
                            "estimated_hours": topic["estimated_hours"],
                            "prerequisites": topic.get("prerequisites", []),
                            "status": "pending",
                            "mastery_score": 0.0,
                        }
                    )
        if topic_records:
            self.topics_repo.batch_create(topic_records)

    def get_syllabus(self, owner_id: str, syllabus_id: str) -> dict[str, Any]:
        record = self.repo.get_owned_or_404(syllabus_id, owner_id)
        return {k: v for k, v in record.items() if k != "extracted_text"}

    def update_syllabus(
        self,
        owner_id: str,
        syllabus_id: str,
        subjects: list[ExtractedSubject],
        title: Optional[str] = None,
    ) -> dict[str, Any]:
        self.repo.get_owned_or_404(syllabus_id, owner_id)
        updates: dict[str, Any] = {
            "subjects": [s.model_dump() for s in subjects],
            "status": "reviewed",
        }
        if title:
            updates["title"] = title
        updated = self.repo.update(syllabus_id, updates)
        return {k: v for k, v in updated.items() if k != "extracted_text"}
