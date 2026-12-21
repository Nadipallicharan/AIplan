"""AI Concept Map generator producing validated React Flow JSON graphs."""

from __future__ import annotations

from typing import Any, Optional

from app.ai.groq_client import GroqClient, get_groq_client
from app.core.exceptions import ValidationError
from app.database.supabase_client import SupabaseManager
from app.database.repositories.collections import ConceptMapRepository
from app.guardrails.rule_engine import GuardrailEngine, get_guardrail_engine
from app.schemas.features import ConceptMapPayload


def _assign_react_flow_positions(nodes: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Assign deterministic layered positions for React Flow rendering."""
    type_tier = {"subject": 0, "unit": 1, "prerequisite": 1, "topic": 2, "concept": 3}
    tier_counts: dict[int, int] = {}
    positioned: list[dict[str, Any]] = []
    for node in nodes:
        tier = type_tier.get(str(node.get("type", "concept")).lower(), 2)
        col = tier_counts.get(tier, 0)
        tier_counts[tier] = col + 1
        positioned.append(
            {
                **node,
                "position": node.get("position") or {"x": col * 240.0, "y": tier * 150.0},
                "data": node.get("data") or {"label": node["label"]},
            }
        )
    return positioned


class ConceptMapService:
    def __init__(
        self,
        db: Optional[SupabaseManager] = None,
        groq: Optional[GroqClient] = None,
        guardrails: Optional[GuardrailEngine] = None,
    ) -> None:
        self.repo = ConceptMapRepository(db)
        self.groq = groq or get_groq_client()
        self.guardrails = guardrails or get_guardrail_engine(self.groq)

    async def generate_concept_map(
        self,
        owner_id: str,
        subject: str,
        chapter: Optional[str] = None,
        topics: Optional[list[str]] = None,
        depth: str = "overview",
    ) -> dict[str, Any]:
        topic_str = ", ".join(topics or [])
        self.guardrails.enforce(
            f"Create an educational concept map for {subject} {chapter or ''} {topic_str}",
            user_id=owner_id,
            module="concept_maps",
        )
        raw = await self.groq.generate_concept_map(
            subject=subject,
            chapter=chapter,
            topics=topics,
            depth=depth,
        )
        try:
            validated = ConceptMapPayload.model_validate(raw)
        except Exception as exc:
            raise ValidationError("Generated concept map failed graph validation", details=str(exc)) from exc

        nodes = _assign_react_flow_positions([n.model_dump() for n in validated.nodes])
        edges = [
            {
                **e.model_dump(),
                "id": e.id or f"e-{e.source}-{e.target}-{idx}",
            }
            for idx, e in enumerate(validated.edges)
        ]

        return self.repo.create(
            {
                "owner_id": owner_id,
                "subject": subject,
                "chapter": chapter,
                "topics": topics or [],
                "depth": depth,
                "nodes": nodes,
                "edges": edges,
            }
        )

    def list_maps(self, owner_id: str, limit: int = 20, cursor: Optional[str] = None) -> tuple[list[dict[str, Any]], Optional[str]]:
        return self.repo.list_by_owner(owner_id, limit=limit, cursor=cursor)

    def get_map(self, owner_id: str, map_id: str) -> dict[str, Any]:
        return self.repo.get_owned_or_404(map_id, owner_id)
