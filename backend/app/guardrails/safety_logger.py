"""Privacy-conscious audit logger for guardrail decisions."""

from __future__ import annotations

import hashlib
from typing import Optional

from app.core.logging import get_logger
from app.core.security import hash_identifier
from app.database.repositories.collections import GuardrailLogRepository
from app.schemas.guardrails import GuardrailDecision

logger = get_logger("app.guardrails.audit")


class SafetyLogger:
    """Logs guardrail policy decisions without storing full private conversations."""

    def __init__(self, repo: Optional[GuardrailLogRepository] = None) -> None:
        self._repo = repo

    def log_decision(
        self,
        user_id: Optional[str],
        module: str,
        message: str,
        decision: GuardrailDecision,
    ) -> None:
        if decision.allowed:
            return

        user_hash = hash_identifier(user_id) if user_id else "anonymous"
        message_hash = hashlib.sha256(message.encode("utf-8")).hexdigest()[:16]
        preview = message[:80] if len(message) <= 80 else f"{message[:77]}..."

        record = {
            "user_hash": user_hash,
            "module": module,
            "label": decision.label.value,
            "action": decision.action.value,
            "reason": decision.reason,
            "source": decision.source,
            "confidence": decision.confidence,
            "policy_version": decision.policy_version,
            "message_hash": message_hash,
            "message_length": len(message),
            "preview_redacted": preview if decision.label.value != "UNSAFE" else "[REDACTED]",
        }
        logger.warning("Guardrail decision recorded", extra={"extra_data": record})

        if self._repo is not None:
            try:
                self._repo.create(record)
            except Exception as exc:
                logger.warning("Unable to persist guardrail audit log to Firestore: %s", exc)
