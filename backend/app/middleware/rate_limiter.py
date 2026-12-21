"""In-memory sliding-window rate limiter middleware (with AI-route tiering)."""

from __future__ import annotations

import threading
import time
from collections import defaultdict, deque
from typing import Deque

from fastapi import Request
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

from app.middleware.error_handler import error_payload

AI_PATH_PREFIXES = (
    "/api/v1/tutor/chat", "/api/v1/tutor/stream", "/api/v1/tutor/quiz", "/api/v1/tutor/index-document",
    "/api/v1/studio/plan", "/api/v1/studio/workshop", "/api/v1/studio/generate-cards",
    "/api/v1/studio/exams", "/api/v1/studio/index", "/api/v1/studio/run",
    "/api/v1/syllabus/analyze",
    "/api/v1/notes/generate",
    "/api/v1/concept-maps/generate",
    "/api/v1/coding/generate",
    "/api/v1/coding/explain",
    "/api/v1/resources/recommend",
    "/api/v1/question-papers/analyze",
    "/api/v1/guardrails/check",
)


class SlidingWindowRateLimiter:
    """Thread-safe sliding window rate limiter keyed by client identity."""

    def __init__(self, limit: int, window_seconds: int = 60) -> None:
        self.limit = limit
        self.window_seconds = window_seconds
        self._hits: dict[str, Deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def allow(self, key: str) -> tuple[bool, int]:
        now = time.monotonic()
        cutoff = now - self.window_seconds
        with self._lock:
            queue = self._hits[key]
            while queue and queue[0] <= cutoff:
                queue.popleft()
            if len(queue) >= self.limit:
                retry_after = max(1, int(self.window_seconds - (now - queue[0])))
                return False, retry_after
            queue.append(now)
            return True, 0


class RateLimitMiddleware(BaseHTTPMiddleware):
    """Applies general and stricter AI-endpoint rate limits."""

    def __init__(self, app, general_limit: int = 60, ai_limit: int = 20) -> None:
        super().__init__(app)
        self._general = SlidingWindowRateLimiter(limit=general_limit, window_seconds=60)
        self._ai = SlidingWindowRateLimiter(limit=ai_limit, window_seconds=60)

    def _client_key(self, request: Request) -> str:
        uid = getattr(request.state, "user_uid", None)
        if uid:
            return f"uid:{uid}"
        forwarded = request.headers.get("X-Forwarded-For", "").split(",")[0].strip()
        ip = forwarded or (request.client.host if request.client else "unknown")
        return f"ip:{ip}"

    async def dispatch(self, request: Request, call_next):
        path = request.url.path
        if path in {"/", "/health", "/docs", "/openapi.json", "/redoc"}:
            return await call_next(request)

        key = self._client_key(request)
        is_ai = any(path.startswith(prefix) for prefix in AI_PATH_PREFIXES)
        limiter = self._ai if is_ai else self._general
        allowed, retry_after = limiter.allow(f"{'ai' if is_ai else 'gen'}:{key}")
        if not allowed:
            return JSONResponse(
                status_code=429,
                headers={"Retry-After": str(retry_after)},
                content=error_payload(
                    "Rate limit exceeded. Please try again later.",
                    "RATE_LIMIT_EXCEEDED",
                    {"retry_after_seconds": retry_after},
                ),
            )
        return await call_next(request)

