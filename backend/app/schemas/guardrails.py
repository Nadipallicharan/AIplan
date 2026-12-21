"""Schemas for the Study-Only AI Guardrail engine."""

from enum import Enum
from typing import Any, Optional

from pydantic import BaseModel, Field


class GuardrailLabel(str, Enum):
    EDUCATIONAL = "EDUCATIONAL"
    NON_EDUCATIONAL = "NON_EDUCATIONAL"
    AMBIGUOUS = "AMBIGUOUS"
    UNSAFE = "UNSAFE"
    PROMPT_INJECTION = "PROMPT_INJECTION"


class GuardrailAction(str, Enum):
    ALLOW = "ALLOW"
    BLOCK = "BLOCK"
    CLARIFY = "CLARIFY"
    REFUSE = "REFUSE"


class GuardrailDecision(BaseModel):
    allowed: bool
    action: GuardrailAction
    label: GuardrailLabel
    confidence: float = Field(ge=0.0, le=1.0)
    reason: str
    policy_version: str
    source: str = Field(description="rule_engine | keyword_filter | ml_classifier | context_analyzer | sanitizer")
    message: Optional[str] = None
    metadata: dict[str, Any] = Field(default_factory=dict)


class GuardrailCheckRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=4000)
    conversation_history: list[str] = Field(default_factory=list, max_length=10)
    module: str = Field(default="general", max_length=50)


class IntentFeedbackRequest(BaseModel):
    text: str = Field(..., min_length=2, max_length=1000)
    label: GuardrailLabel
    notes: Optional[str] = Field(default=None, max_length=300)
