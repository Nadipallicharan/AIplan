"""Smart learning resource finder avoiding fabricated URLs."""

from __future__ import annotations

from typing import Any, Optional

import httpx

from app.ai.groq_client import GroqClient, get_groq_client
from app.core.config import Settings, get_settings
from app.core.logging import get_logger
from app.database.supabase_client import SupabaseManager
from app.database.repositories.collections import LearningResourceRepository
from app.guardrails.rule_engine import GuardrailEngine, get_guardrail_engine

logger = get_logger(__name__)


class ResourceService:
    def __init__(
        self,
        db: Optional[SupabaseManager] = None,
        groq: Optional[GroqClient] = None,
        guardrails: Optional[GuardrailEngine] = None,
        settings: Optional[Settings] = None,
    ) -> None:
        self.repo = LearningResourceRepository(db)
        self.groq = groq or get_groq_client()
        self.guardrails = guardrails or get_guardrail_engine(self.groq)
        self.settings = settings or get_settings()

    async def _search_trusted_provider(self, query: str) -> list[dict[str, Any]]:
        """Query an optional configured search provider (Tavily or Serper) for real URLs."""
        provider = self.settings.search_provider.strip().lower()
        api_key = self.settings.search_api_key.strip()
        if not provider or not api_key:
            return []

        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                if provider == "tavily":
                    res = await client.post(
                        "https://api.tavily.com/search",
                        json={"api_key": api_key, "query": query, "max_results": 5},
                    )
                    res.raise_for_status()
                    data = res.json()
                    return [
                        {
                            "title": item.get("title", ""),
                            "url": item.get("url"),
                            "description": item.get("content", "")[:300],
                            "resource_type": "web",
                            "source": "tavily",
                        }
                        for item in data.get("results", [])
                        if item.get("url")
                    ]
                if provider == "serper":
                    res = await client.post(
                        "https://google.serper.dev/search",
                        headers={"X-API-KEY": api_key},
                        json={"q": query, "num": 5},
                    )
                    res.raise_for_status()
                    data = res.json()
                    return [
                        {
                            "title": item.get("title", ""),
                            "url": item.get("link"),
                            "description": item.get("snippet", "")[:300],
                            "resource_type": "web",
                            "source": "serper",
                        }
                        for item in data.get("organic", [])
                        if item.get("link")
                    ]
        except Exception as exc:
            logger.warning("Trusted search provider (%s) error: %s", provider, exc)
        return []

    async def recommend(
        self,
        owner_id: str,
        subject: str,
        topic: str,
        difficulty: str = "intermediate",
        weak_areas: Optional[list[str]] = None,
        preferred_types: Optional[list[str]] = None,
    ) -> dict[str, Any]:
        self.guardrails.enforce(
            f"Recommend learning resources for {subject}: {topic}",
            user_id=owner_id,
            module="resources",
        )
        verified_links = await self._search_trusted_provider(f"{subject} {topic} {difficulty} tutorial lecture")
        ai_suggestions = await self.groq.recommend_learning_resources(
            subject=subject,
            topic=topic,
            difficulty=difficulty,
            weak_areas=weak_areas,
            preferred_types=preferred_types,
        )

        # Strip any URL emitted by LLM to guarantee zero fabricated URLs
        curated_guides: list[dict[str, Any]] = []
        for item in ai_suggestions.get("resources", []):
            curated_guides.append(
                {
                    "title": item.get("title", ""),
                    "resource_type": item.get("resource_type", "article"),
                    "difficulty": item.get("difficulty", difficulty),
                    "description": item.get("description", ""),
                    "search_query": item.get("search_query", f"{subject} {topic}"),
                    "url": None,
                    "source": "ai_guide_no_url",
                }
            )

        return {
            "subject": subject,
            "topic": topic,
            "verified_web_resources": verified_links,
            "recommended_study_guides": curated_guides,
            "study_tips": ai_suggestions.get("study_tips", []),
            "search_provider_configured": bool(self.settings.search_provider and self.settings.search_api_key),
        }

    def list_saved(self, owner_id: str, limit: int = 20, cursor: Optional[str] = None) -> tuple[list[dict[str, Any]], Optional[str]]:
        return self.repo.list_by_owner(owner_id, limit=limit, cursor=cursor)

    def save_resource(self, owner_id: str, data: dict[str, Any]) -> dict[str, Any]:
        return self.repo.create({**data, "owner_id": owner_id})
