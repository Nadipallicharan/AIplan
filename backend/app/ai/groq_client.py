"""Centralized asynchronous Groq API client with retries, timeouts, and JSON validation."""

from __future__ import annotations

import asyncio
import json
import re
from typing import Any, Optional, Type

from pydantic import BaseModel

from app.ai.prompts.study_assistant import (
    CODE_EXPLANATION_PROMPT,
    CODING_CHALLENGE_PROMPT,
    CONCEPT_MAP_PROMPT,
    GUARDRAIL_CLASSIFY_PROMPT,
    NOTES_GENERATION_PROMPT,
    QUESTION_PAPER_PROMPT,
    QUIZ_GENERATION_PROMPT,
    RESOURCE_RECOMMENDATION_PROMPT,
    STUDY_ASSISTANT_SYSTEM_PROMPT,
    SYLLABUS_ANALYSIS_PROMPT,
    TUTOR_RAG_PROMPT,
    TUTOR_SYSTEM,
)
from app.core.config import Settings, get_settings
from app.core.exceptions import ConfigurationError, ExternalServiceError, RateLimitError
from app.core.logging import get_logger

logger = get_logger(__name__)

JSON_FENCE_RE = re.compile(r"```(?:json)?\s*(.*?)\s*```", re.DOTALL | re.IGNORECASE)


def _extract_json_object(raw_text: str) -> dict[str, Any]:
    """Parse JSON from a model response, tolerating markdown code fences."""
    cleaned = raw_text.strip()
    fence_match = JSON_FENCE_RE.search(cleaned)
    if fence_match:
        cleaned = fence_match.group(1).strip()

    try:
        parsed = json.loads(cleaned)
    except json.JSONDecodeError:
        start = cleaned.find("{")
        end = cleaned.rfind("}")
        if start == -1 or end == -1 or end <= start:
            raise ExternalServiceError(
                "AI model returned an invalid JSON response",
                code="AI_INVALID_JSON",
            )
        try:
            parsed = json.loads(cleaned[start : end + 1])
        except json.JSONDecodeError as exc:
            raise ExternalServiceError(
                "AI model returned malformed JSON",
                code="AI_INVALID_JSON",
            ) from exc

    if not isinstance(parsed, dict):
        raise ExternalServiceError(
            "AI model JSON response must be an object",
            code="AI_INVALID_JSON",
        )
    return parsed


class GroqClient:
    """Async Groq wrapper with centralized error handling, retries, and structured output."""

    def __init__(self, settings: Optional[Settings] = None) -> None:
        self._settings = settings or get_settings()
        self._client: Optional[Any] = None

    @property
    def model(self) -> str:
        return self._settings.groq_model.strip()

    @property
    def is_configured(self) -> bool:
        return bool(self._settings.groq_api_key.strip() and self.model)

    def _ensure_configured(self) -> None:
        if not self._settings.groq_api_key.strip():
            raise ConfigurationError(
                "Groq API key is not configured",
                details="Set GROQ_API_KEY in your environment.",
            )
        if not self.model:
            raise ConfigurationError(
                "Groq model is not configured",
                details="Set GROQ_MODEL in your environment (e.g., llama-3.3-70b-versatile).",
            )

    def _get_client(self) -> Any:
        self._ensure_configured()
        if self._client is None:
            try:
                from groq import AsyncGroq
            except ImportError as exc:
                raise ConfigurationError("The 'groq' package is not installed") from exc
            self._client = AsyncGroq(
                api_key=self._settings.groq_api_key.strip(),
                timeout=float(self._settings.groq_timeout),
                max_retries=0,  # Managed explicitly below for consistent logging
            )
        return self._client

    async def generate_response(
        self,
        prompt: str,
        system_prompt: Optional[str] = None,
        temperature: float = 0.3,
        max_tokens: int = 2048,
        json_mode: bool = False,
        history: Optional[list[dict[str, str]]] = None,
    ) -> str:
        """Send an async chat completion request to Groq with controlled retries."""
        client = self._get_client()
        messages: list[dict[str, str]] = [
            {"role": "system", "content": system_prompt or STUDY_ASSISTANT_SYSTEM_PROMPT}
        ]
        if history:
            for item in history[-8:]:
                role = item.get("role", "user")
                if role in {"user", "assistant"} and item.get("content"):
                    messages.append({"role": role, "content": str(item["content"])})
        messages.append({"role": "user", "content": prompt})

        kwargs: dict[str, Any] = {
            "model": self.model,
            "messages": messages,
            "temperature": temperature,
            "max_tokens": max_tokens,
        }
        if json_mode:
            kwargs["response_format"] = {"type": "json_object"}

        attempts = self._settings.groq_max_retries + 1
        last_error: Optional[Exception] = None

        for attempt in range(1, attempts + 1):
            try:
                completion = await asyncio.wait_for(
                    client.chat.completions.create(**kwargs),
                    timeout=float(self._settings.groq_timeout),
                )
                content = completion.choices[0].message.content or ""
                if not content.strip():
                    raise ExternalServiceError("Groq returned an empty response", code="AI_EMPTY_RESPONSE")
                return content.strip()
            except asyncio.TimeoutError as exc:
                last_error = exc
                logger.warning("Groq timeout on attempt %s/%s", attempt, attempts)
            except ExternalServiceError:
                raise
            except Exception as exc:
                status_code = getattr(exc, "status_code", None)
                last_error = exc
                if status_code == 429:
                    logger.warning("Groq rate limit hit on attempt %s/%s", attempt, attempts)
                    if attempt == attempts:
                        raise RateLimitError(
                            "AI service rate limit reached. Please retry shortly."
                        ) from exc
                elif status_code in {400, 401, 403, 404}:
                    logger.error("Groq client error (status=%s): %s", status_code, exc)
                    raise ExternalServiceError(
                        "AI service rejected the request. Check API key and model configuration.",
                        code="AI_REQUEST_REJECTED",
                    ) from exc
                else:
                    logger.warning("Groq API error on attempt %s/%s: %s", attempt, attempts, exc)

            if attempt < attempts:
                await asyncio.sleep(0.5 * (2 ** (attempt - 1)))

        raise ExternalServiceError(
            "AI service is temporarily unavailable. Please try again.",
            code="AI_UNAVAILABLE",
            details=type(last_error).__name__ if last_error else None,
        )

    async def generate_structured_response(
        self,
        prompt: str,
        system_prompt: Optional[str] = None,
        schema_model: Optional[Type[BaseModel]] = None,
        temperature: float = 0.2,
        max_tokens: int = 3072,
    ) -> dict[str, Any]:
        """Request JSON output from Groq and optionally validate with a Pydantic model."""
        raw = await self.generate_response(
            prompt=prompt,
            system_prompt=system_prompt,
            temperature=temperature,
            max_tokens=max_tokens,
            json_mode=True,
        )
        data = _extract_json_object(raw)
        if schema_model is not None:
            validated = schema_model.model_validate(data)
            return validated.model_dump()
        return data

    async def generate_notes(
        self,
        text: str,
        title: str,
        subject: str,
        detail_level: str = "structured",
        include_revision_sheet: bool = True,
    ) -> dict[str, Any]:
        prompt = NOTES_GENERATION_PROMPT.format(
            detail_level=detail_level,
            subject=subject,
            title=title,
            include_revision_sheet=str(include_revision_sheet).lower(),
            text=text[:30000],
        )
        return await self.generate_structured_response(prompt=prompt, max_tokens=4096)

    async def generate_quiz(
        self,
        topic: str,
        subject: str = "General Academics",
        num_questions: int = 5,
        difficulty: str = "medium",
    ) -> dict[str, Any]:
        prompt = QUIZ_GENERATION_PROMPT.format(
            num_questions=num_questions,
            difficulty=difficulty,
            topic=topic,
            subject=subject,
        )
        return await self.generate_structured_response(prompt=prompt, max_tokens=3072)

    async def analyze_syllabus(
        self,
        text: str,
        subject_hint: Optional[str] = None,
    ) -> dict[str, Any]:
        prompt = SYLLABUS_ANALYSIS_PROMPT.format(
            subject_hint=subject_hint or "Not specified",
            text=text[:35000],
        )
        return await self.generate_structured_response(prompt=prompt, max_tokens=4096)

    async def generate_concept_map(
        self,
        subject: str,
        chapter: Optional[str] = None,
        topics: Optional[list[str]] = None,
        depth: str = "overview",
    ) -> dict[str, Any]:
        prompt = CONCEPT_MAP_PROMPT.format(
            subject=subject,
            chapter=chapter or "General",
            topics=", ".join(topics or []) or "Core concepts",
            depth=depth,
        )
        return await self.generate_structured_response(prompt=prompt, max_tokens=3072)

    async def analyze_question_paper(
        self,
        text: str,
        subject_hint: Optional[str] = None,
    ) -> dict[str, Any]:
        prompt = QUESTION_PAPER_PROMPT.format(
            subject_hint=subject_hint or "Not specified",
            text=text[:35000],
        )
        return await self.generate_structured_response(prompt=prompt, max_tokens=4096)

    async def _live_answer(self, prompt, history, emit, system):
        messages = [{"role": "system", "content": system}, *(history or [])[-8:],
                    {"role": "user", "content": prompt}]
        try:
            async with asyncio.timeout(self._settings.groq_timeout):
                stream = await self._get_client().chat.completions.create(
                    messages=messages, model=self.model, temperature=0.35, max_tokens=2048, stream=True)
                text = ""
                async for chunk in stream:
                    if chunk.choices:
                        text += chunk.choices[0].delta.content or ""
                        await emit(text)
                if text.strip():
                    return text.strip()
        except ConfigurationError:
            raise
        except Exception as exc:
            raise ExternalServiceError("Tutor stream interrupted. Retry the question.") from exc
        raise ExternalServiceError("The tutor returned an empty reply.")

    async def generate_tutor_response(
        self,
        question: str,
        context: str = "",
        subject: Optional[str] = None,
        knowledge_level: str = "intermediate",
        history: Optional[list[dict[str, str]]] = None,
        teaching: str = "",
        emit=None,
    ) -> str:
        prompt = TUTOR_RAG_PROMPT.format(
            knowledge_level=knowledge_level,
            subject=subject or "General Academics",
            context=context or "No uploaded document context provided.",
            question=question,
        )
        system = TUTOR_SYSTEM + "\n" + teaching
        if emit:
            return await self._live_answer(prompt, history, emit, system)
        return await self.generate_response(
            prompt=prompt,
            system_prompt=system,
            history=history,
            temperature=0.35,
            max_tokens=2048,
        )

    async def explain_code(
        self,
        language: str,
        code: str,
        compiler_output: Optional[str] = None,
        question: Optional[str] = None,
    ) -> dict[str, Any]:
        prompt = CODE_EXPLANATION_PROMPT.format(
            language=language,
            question=question or "Explain this code, errors, and complexity.",
            compiler_output=compiler_output or "None provided",
            code=code[:20000],
        )
        return await self.generate_structured_response(prompt=prompt, max_tokens=3072)

    async def generate_coding_challenge(
        self,
        topic: str,
        language: str = "python",
        difficulty: str = "intermediate",
    ) -> dict[str, Any]:
        prompt = CODING_CHALLENGE_PROMPT.format(
            language=language,
            topic=topic,
            difficulty=difficulty,
        )
        return await self.generate_structured_response(prompt=prompt, max_tokens=3072)

    async def recommend_learning_resources(
        self,
        subject: str,
        topic: str,
        difficulty: str = "intermediate",
        weak_areas: Optional[list[str]] = None,
        preferred_types: Optional[list[str]] = None,
    ) -> dict[str, Any]:
        prompt = RESOURCE_RECOMMENDATION_PROMPT.format(
            subject=subject,
            topic=topic,
            difficulty=difficulty,
            weak_areas=", ".join(weak_areas or []) or "None specified",
            preferred_types=", ".join(preferred_types or []) or "Any",
        )
        return await self.generate_structured_response(prompt=prompt, max_tokens=2500)

    async def classify_intent(self, message: str) -> dict[str, Any]:
        prompt = GUARDRAIL_CLASSIFY_PROMPT.format(message=message[:1500])
        return await self.generate_structured_response(
            prompt=prompt,
            system_prompt="You are a strict educational intent classifier. Respond only in JSON.",
            temperature=0.0,
            max_tokens=256,
        )


_groq_client: Optional[GroqClient] = None


def get_groq_client() -> GroqClient:
    global _groq_client
    if _groq_client is None:
        _groq_client = GroqClient()
    return _groq_client
