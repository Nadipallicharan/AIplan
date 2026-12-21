"""Previous question paper analyzer using PyMuPDF/OCR, Groq extraction, and TF-IDF similarity grouping."""

from __future__ import annotations

import uuid
from collections import Counter
from typing import Any, Optional

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from app.ai.groq_client import GroqClient, get_groq_client
from app.core.exceptions import NotFoundError, ValidationError
from app.database.supabase_client import SupabaseManager, get_supabase_manager
from app.database.repositories.collections import QuestionAnalysisRepository, QuestionPaperRepository
from app.guardrails.rule_engine import GuardrailEngine, get_guardrail_engine
from app.rag.document_loader import extract_pdf_pages


def cluster_similar_questions(questions: list[dict[str, Any]], threshold: float = 0.45) -> list[list[str]]:
    """Group semantically/lexically similar question texts using TF-IDF cosine similarity."""
    texts = [str(q.get("text", "")).strip() for q in questions if str(q.get("text", "")).strip()]
    if len(texts) < 2:
        return [[t] for t in texts]

    vectorizer = TfidfVectorizer(stop_words="english")
    try:
        matrix = vectorizer.fit_transform(texts)
    except ValueError:
        return [[t] for t in texts]
    sim = cosine_similarity(matrix)

    visited: set[int] = set()
    groups: list[list[str]] = []
    for i in range(len(texts)):
        if i in visited:
            continue
        group = [texts[i]]
        visited.add(i)
        for j in range(i + 1, len(texts)):
            if j not in visited and sim[i, j] >= threshold:
                group.append(texts[j])
                visited.add(j)
        if len(group) >= 2:
            groups.append(group)
    return groups


class QuestionPaperService:
    def __init__(
        self,
        db: Optional[SupabaseManager] = None,
        groq: Optional[GroqClient] = None,
        guardrails: Optional[GuardrailEngine] = None,
    ) -> None:
        self.db = db or get_supabase_manager()
        self.papers = QuestionPaperRepository(self.db)
        self.analyses = QuestionAnalysisRepository(self.db)
        self.groq = groq or get_groq_client()
        self.guardrails = guardrails or get_guardrail_engine(self.groq)

    def upload_paper(
        self,
        owner_id: str,
        filename: str,
        content: bytes,
        sha256: str,
        subject: str = "General",
        exam_year: Optional[int] = None,
    ) -> dict[str, Any]:
        paper_id = str(uuid.uuid4())
        storage_path = f"users/{owner_id}/question_papers/{paper_id}_{filename}"
        extracted = extract_pdf_pages(content)
        self.db.upload_bytes(
            storage_path=storage_path,
            content=content,
            content_type="application/pdf",
            metadata={"owner_id": owner_id, "sha256": sha256},
        )
        record = self.papers.create(
            {
                "owner_id": owner_id,
                "subject": subject,
                "exam_year": exam_year,
                "filename": filename,
                "storage_path": storage_path,
                "sha256": sha256,
                "total_pages": extracted.total_pages,
                "ocr_pages": extracted.ocr_pages,
                "extracted_text": extracted.full_text[:100000],
                "injections_removed": extracted.sanitized_injections_removed,
                "status": "uploaded",
            },
            doc_id=paper_id,
        )
        return {k: v for k, v in record.items() if k != "extracted_text"}

    async def analyze_paper(
        self,
        owner_id: str,
        paper_id: str,
        subject_hint: Optional[str] = None,
    ) -> dict[str, Any]:
        paper = self.papers.get_owned_or_404(paper_id, owner_id)
        text = paper.get("extracted_text", "")
        if not text.strip():
            raise ValidationError("No extracted text found in the uploaded question paper")

        safe_text, removed = self.guardrails.sanitize_document(text)
        ai_result = await self.groq.analyze_question_paper(
            text=safe_text,
            subject_hint=subject_hint or paper.get("subject"),
        )
        questions = [q for q in (ai_result.get("questions") or []) if isinstance(q,dict) and str(q.get("text") or "").strip()]
        if not questions:
            raise ValidationError("No questions detected. Upload a clearer exam paper with numbered questions.")

        topic_counts = Counter(str(q.get("topic", "Unclassified")).strip() for q in questions if q.get("topic"))
        unit_counts = Counter(str(q.get("unit", "General")).strip() for q in questions if q.get("unit"))
        concept_counts = Counter(str(q.get("concept", "")).strip() for q in questions if q.get("concept"))
        similar_groups = cluster_similar_questions(questions)

        total_q = max(1, len(questions))
        topic_frequency = [
            {
                "topic": topic,
                "count": count,
                "percentage": round((count / total_q) * 100, 1),
            }
            for topic, count in topic_counts.most_common()
        ]
        recurring_concepts = [
            {"concept": concept, "count": count}
            for concept, count in concept_counts.most_common(15)
            if count >= 2
        ]

        analysis = self.analyses.create(
            {
                "owner_id": owner_id,
                "paper_id": paper_id,
                "subject": ai_result.get("subject") or paper.get("subject"),
                "questions": questions,
                "total_questions": len(questions),
                "partial": len(text)>35000,
                "topic_frequency": topic_frequency,
                "unit_distribution": dict(unit_counts),
                "recurring_concepts": recurring_concepts,
                "similar_question_groups": similar_groups,
                "injections_removed": removed,
                "disclaimer": (
                    "Frequency statistics reflect only this historical paper. "
                    "No topic is guaranteed to appear in future examinations."
                ),
            }
        )
        self.papers.update(paper_id, {"status": "analyzed", "latest_analysis_id": analysis["id"]})
        return analysis

    def get_analysis(self, owner_id: str, paper_id: str) -> dict[str, Any]:
        paper = self.papers.get_owned_or_404(paper_id, owner_id)
        analysis_id = paper.get("latest_analysis_id")
        if analysis_id:
            return self.analyses.get_owned_or_404(analysis_id, owner_id)
        items, _ = self.analyses.list_where(
            filters=[("owner_id", "==", owner_id), ("paper_id", "==", paper_id)],
            order_by="created_at",
            descending=True,
            limit=1,
        )
        if not items:
            raise NotFoundError("No analysis found for this question paper yet")
        return items[0]
