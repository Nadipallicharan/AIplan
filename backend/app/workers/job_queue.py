"""Firestore-backed persistent job queue with controlled retry semantics."""

from __future__ import annotations

import uuid
from typing import Any, Awaitable, Callable, Optional

from app.core.config import get_settings
from app.core.logging import get_logger
from app.database.supabase_client import SupabaseManager
from app.database.repositories.collections import BackgroundJobRepository

logger = get_logger(__name__)

JobHandler = Callable[[dict[str, Any]], Awaitable[dict[str, Any]]]


class PersistentJobQueue:
    """Persists async background tasks to Firestore so status survives restarts."""

    def __init__(self, db: Optional[SupabaseManager] = None) -> None:
        self.repo = BackgroundJobRepository(db)
        self._handlers: dict[str, JobHandler] = {}
        self.max_retries = get_settings().worker_max_retries

    def register(self, job_type: str, handler: JobHandler) -> None:
        self._handlers[job_type] = handler

    def enqueue(self, owner_id: str, job_type: str, payload: dict[str, Any]) -> dict[str, Any]:
        job_id = str(uuid.uuid4())
        return self.repo.create(
            {
                "owner_id": owner_id,
                "job_type": job_type,
                "payload": payload,
                "status": "pending",
                "attempts": 0,
                "max_retries": self.max_retries,
                "result": None,
                "error": None,
            },
            doc_id=job_id,
        )

    def get_job(self, owner_id: str, job_id: str) -> dict[str, Any]:
        return self.repo.get_owned_or_404(job_id, owner_id)

    async def process_job(self, job: dict[str, Any]) -> dict[str, Any]:
        job_id = job["id"]
        job_type = job.get("job_type", "")
        handler = self._handlers.get(job_type)
        if handler is None:
            return self.repo.update(job_id, {"status": "failed", "error": f"No handler registered for '{job_type}'"})

        attempts = int(job.get("attempts", 0)) + 1
        self.repo.update(job_id, {"status": "running", "attempts": attempts})
        try:
            result = await handler(job)
            return self.repo.update(job_id, {"status": "completed", "result": result, "error": None})
        except Exception as exc:
            max_retries = int(job.get("max_retries", self.max_retries))
            next_status = "pending" if attempts <= max_retries else "failed"
            logger.error("Background job %s (%s) failed (attempt %s): %s", job_id, job_type, attempts, exc)
            return self.repo.update(job_id, {"status": next_status, "error": str(exc)[:500]})

    async def run_pending_once(self, batch_size: int = 10) -> int:
        pending, _ = self.repo.list_where(
            filters=[("status", "==", "pending")],
            order_by="created_at",
            descending=False,
            limit=batch_size,
        )
        for job in pending:
            await self.process_job(job)
        return len(pending)
