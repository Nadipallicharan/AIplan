"""Versioned policy definitions for StudyMind AI's study-only guardrail engine."""

from app.ai.prompts.study_assistant import (
    AMBIGUOUS_CLARIFICATION_RESPONSE,
    BLOCKED_EDUCATIONAL_RESPONSE,
    PROMPT_INJECTION_REFUSAL_RESPONSE,
    UNSAFE_REFUSAL_RESPONSE,
)
from app.schemas.guardrails import GuardrailAction, GuardrailLabel

POLICY_VERSION = "2026.1.0"

ALLOWED_CATEGORIES: tuple[str, ...] = (
    "mathematics_and_statistics",
    "physics_and_chemistry",
    "computer_science",
    "programming_for_learning",
    "engineering_subjects",
    "academic_examinations",
    "university_syllabus_and_curriculum",
    "study_planning",
    "educational_notes_and_summaries",
    "assignments_and_academic_projects",
    "learning_resources",
    "coding_practice",
    "academic_career_and_skill_development",
    "academic_productivity",
    "educational_research",
    "language_learning",
    "academic_writing_and_explanations",
)

BLOCKED_CATEGORIES: tuple[str, ...] = (
    "general_entertainment",
    "unrelated_social_media_content",
    "general_shopping_advice",
    "unrelated_political_discussion",
    "general_gossip",
    "unrelated_personal_conversation",
    "unrelated_business_and_marketing",
    "general_purpose_chatbot",
)

LABEL_TO_ACTION: dict[GuardrailLabel, GuardrailAction] = {
    GuardrailLabel.EDUCATIONAL: GuardrailAction.ALLOW,
    GuardrailLabel.NON_EDUCATIONAL: GuardrailAction.BLOCK,
    GuardrailLabel.AMBIGUOUS: GuardrailAction.CLARIFY,
    GuardrailLabel.UNSAFE: GuardrailAction.REFUSE,
    GuardrailLabel.PROMPT_INJECTION: GuardrailAction.REFUSE,
}

LABEL_TO_RESPONSE: dict[GuardrailLabel, str | None] = {
    GuardrailLabel.EDUCATIONAL: None,
    GuardrailLabel.NON_EDUCATIONAL: BLOCKED_EDUCATIONAL_RESPONSE,
    GuardrailLabel.AMBIGUOUS: AMBIGUOUS_CLARIFICATION_RESPONSE,
    GuardrailLabel.UNSAFE: UNSAFE_REFUSAL_RESPONSE,
    GuardrailLabel.PROMPT_INJECTION: PROMPT_INJECTION_REFUSAL_RESPONSE,
}
