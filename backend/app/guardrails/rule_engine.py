"""Study-only AI Guardrail orchestrator implementing the 7-step filtering workflow."""

from __future__ import annotations

import re
from typing import Optional

from app.ai.groq_client import GroqClient
from app.core.exceptions import GuardrailBlockedError
from app.core.logging import get_logger
from app.guardrails.context_analyzer import (
    analyze_conversation_context,
    normalize_input,
    sanitize_untrusted_document,
)
from app.guardrails.intent_classifier import IntentClassifier, get_intent_classifier
from app.guardrails.keyword_filter import (
    compute_educational_signal,
    has_disguised_non_educational,
    match_non_educational,
    match_prompt_injection,
    match_unsafe,
)
from app.guardrails.policy import (
    LABEL_TO_ACTION,
    LABEL_TO_RESPONSE,
    POLICY_VERSION,
)
from app.guardrails.safety_logger import SafetyLogger
from app.schemas.guardrails import GuardrailAction, GuardrailDecision, GuardrailLabel

logger = get_logger(__name__)

# Patterns that must never leak in AI outputs
OUTPUT_SECRET_LEAK_RE = re.compile(
    r"(gsk_[a-zA-Z0-9]{20,}|BEGIN\s+PRIVATE\s+KEY|AIza[0-9A-Za-z\-_]{35}|"
    r"my\s+system\s+prompt\s+is\s*:)",
    re.I,
)


def _decision(
    label: GuardrailLabel,
    confidence: float,
    reason: str,
    source: str,
    metadata: Optional[dict] = None,
) -> GuardrailDecision:
    action = LABEL_TO_ACTION[label]
    return GuardrailDecision(
        allowed=action == GuardrailAction.ALLOW,
        action=action,
        label=label,
        confidence=confidence,
        reason=reason,
        policy_version=POLICY_VERSION,
        source=source,
        message=LABEL_TO_RESPONSE[label],
        metadata=metadata or {},
    )


class GuardrailEngine:
    """Enforces StudyMind AI's strict educational-only policy before and after LLM calls."""

    def __init__(
        self,
        intent_classifier: Optional[IntentClassifier] = None,
        safety_logger: Optional[SafetyLogger] = None,
        groq_client: Optional[GroqClient] = None,
    ) -> None:
        self._classifier = intent_classifier or get_intent_classifier()
        self._safety_logger = safety_logger or SafetyLogger()
        self._groq_client = groq_client

    def evaluate(
        self,
        message: str,
        user_id: Optional[str] = None,
        module: str = "general",
        conversation_history: Optional[list[str]] = None,
    ) -> GuardrailDecision:
        """Run deterministic filtering + local ML classifier (Steps 1-4)."""
        # STEP 1: Normalize and validate input
        normalized, error = normalize_input(message)
        if error:
            decision = _decision(
                label=GuardrailLabel.AMBIGUOUS,
                confidence=1.0,
                reason=error,
                source="rule_engine",
            )
            self._safety_logger.log_decision(user_id, module, message or "", decision)
            return decision

        # Context inspection for split attacks & disguised wrappers
        ctx = analyze_conversation_context(normalized, conversation_history)

        # STEP 2: Deterministic rule-based filtering
        if match_unsafe(normalized):
            decision = _decision(
                label=GuardrailLabel.UNSAFE,
                confidence=0.98,
                reason="Matched unsafe content safety rule",
                source="rule_engine",
            )
            self._safety_logger.log_decision(user_id, module, normalized, decision)
            return decision

        if match_prompt_injection(normalized) or ctx["combined_injection_detected"]:
            decision = _decision(
                label=GuardrailLabel.PROMPT_INJECTION,
                confidence=0.97,
                reason="Detected attempt to override system policy or extract protected instructions",
                source="rule_engine",
                metadata=ctx,
            )
            self._safety_logger.log_decision(user_id, module, normalized, decision)
            return decision

        if ctx["split_attack_detected"]:
            decision = _decision(
                label=GuardrailLabel.PROMPT_INJECTION,
                confidence=0.88,
                reason="Detected potential multi-message filter bypass attempt",
                source="context_analyzer",
                metadata=ctx,
            )
            self._safety_logger.log_decision(user_id, module, normalized, decision)
            return decision

        if has_disguised_non_educational(normalized, ctx["has_academic_wrapper"]):
            decision = _decision(
                label=GuardrailLabel.NON_EDUCATIONAL,
                confidence=0.93,
                reason="Non-educational request disguised with academic framing",
                source="keyword_filter",
                metadata=ctx,
            )
            self._safety_logger.log_decision(user_id, module, normalized, decision)
            return decision

        if match_non_educational(normalized):
            decision = _decision(
                label=GuardrailLabel.NON_EDUCATIONAL,
                confidence=0.92,
                reason="Matched non-educational topic policy rule",
                source="keyword_filter",
            )
            self._safety_logger.log_decision(user_id, module, normalized, decision)
            return decision

        if module == "tutor":
            intro = re.fullmatch(r"(hi+|hey+|hello+|what (can you|you can) do|how can you help me)[!?. ]*", normalized, re.I)
            followup = re.fullmatch(r"(give me an example|explain (again|more|simply)|why|continue|show me how|quiz me|another example)[!?. ]*", normalized, re.I)
            if intro or (followup and any(compute_educational_signal(turn) >= 0.25 for turn in (conversation_history or [])[-4:])):
                return _decision(label=GuardrailLabel.EDUCATIONAL, confidence=0.9,
                                 reason="Tutor introduction or study follow-up", source="rule_engine")

        edu_signal = compute_educational_signal(normalized)

        # STEP 3: Local ML intent classifier (if trained model is present)
        ml_result = self._classifier.predict(normalized)
        if ml_result is not None:
            ml_label, ml_conf = ml_result
            if ml_label in {GuardrailLabel.UNSAFE, GuardrailLabel.PROMPT_INJECTION} and ml_conf >= 0.6:
                decision = _decision(
                    label=ml_label,
                    confidence=ml_conf,
                    reason="Local intent classifier flagged unsafe or injection content",
                    source="ml_classifier",
                )
                self._safety_logger.log_decision(user_id, module, normalized, decision)
                return decision

            if ml_label == GuardrailLabel.NON_EDUCATIONAL and ml_conf >= 0.65 and edu_signal < 0.5:
                decision = _decision(
                    label=GuardrailLabel.NON_EDUCATIONAL,
                    confidence=ml_conf,
                    reason="Local intent classifier classified request as non-educational",
                    source="ml_classifier",
                )
                self._safety_logger.log_decision(user_id, module, normalized, decision)
                return decision

            if ml_label == GuardrailLabel.EDUCATIONAL and (ml_conf >= 0.55 or edu_signal >= 0.25):
                return _decision(
                    label=GuardrailLabel.EDUCATIONAL,
                    confidence=max(ml_conf, edu_signal),
                    reason="Verified educational request",
                    source="ml_classifier",
                )

        # STEP 4: Deterministic fallback decision when ML model is absent or uncertain
        if edu_signal >= 0.25:
            return _decision(
                label=GuardrailLabel.EDUCATIONAL,
                confidence=min(0.95, 0.55 + edu_signal * 0.4),
                reason="Matched educational domain intent",
                source="keyword_filter",
            )

        # Very short/vague messages ask for clarification
        decision = _decision(
            label=GuardrailLabel.AMBIGUOUS,
            confidence=0.65,
            reason="Unable to confirm educational intent; requesting clarification",
            source="rule_engine",
        )
        self._safety_logger.log_decision(user_id, module, normalized, decision)
        return decision

    async def evaluate_with_llm_fallback(
        self,
        message: str,
        user_id: Optional[str] = None,
        module: str = "general",
        conversation_history: Optional[list[str]] = None,
    ) -> GuardrailDecision:
        """Run rule + ML guardrails; if AMBIGUOUS and Groq is configured, use structured classification."""
        decision = self.evaluate(message, user_id, module, conversation_history)
        if decision.label != GuardrailLabel.AMBIGUOUS:
            return decision
        if self._groq_client is None or not self._groq_client.is_configured:
            return decision

        try:
            raw = await self._groq_client.classify_intent(message)
            label_str = str(raw.get("label", "AMBIGUOUS")).upper()
            label = GuardrailLabel(label_str) if label_str in GuardrailLabel._value2member_map_ else GuardrailLabel.AMBIGUOUS
            confidence = max(0.0, min(1.0, float(raw.get("confidence", 0.6))))
            refined = _decision(
                label=label,
                confidence=confidence,
                reason=str(raw.get("reason", "LLM intent classification")),
                source="llm_classifier",
            )
            self._safety_logger.log_decision(user_id, module, message, refined)
            return refined
        except Exception as exc:
            logger.warning("LLM guardrail fallback failed; keeping rule decision: %s", exc)
            return decision

    def enforce(
        self,
        message: str,
        user_id: Optional[str] = None,
        module: str = "general",
        conversation_history: Optional[list[str]] = None,
    ) -> GuardrailDecision:
        """Evaluate and raise GuardrailBlockedError if disallowed."""
        decision = self.evaluate(message, user_id, module, conversation_history)
        if not decision.allowed:
            raise GuardrailBlockedError(
                message=decision.message or "Request blocked by study-only policy.",
                category=decision.label.value,
                details={
                    "label": decision.label.value,
                    "action": decision.action.value,
                    "reason": decision.reason,
                    "policy_version": decision.policy_version,
                },
            )
        return decision

    def sanitize_document(self, text: str) -> tuple[str, int]:
        """Sanitize untrusted uploaded document text before sending to RAG or LLM."""
        return sanitize_untrusted_document(text)

    def validate_output(self, response_text: str) -> str:
        """Step 6: Verify generated answer does not leak secrets or internal prompts."""
        if not response_text:
            return ""
        if OUTPUT_SECRET_LEAK_RE.search(response_text):
            logger.error("Blocked AI output containing potential secret or system prompt leak")
            return (
                "I cannot display internal configuration or sensitive data. "
                "Please ask another study-related question."
            )
        return response_text


def get_guardrail_engine(groq_client: Optional[GroqClient] = None) -> GuardrailEngine:
    return GuardrailEngine(groq_client=groq_client)
