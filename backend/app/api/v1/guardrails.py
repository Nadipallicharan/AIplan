"""Study-only AI Guardrail inspection, policy info, and reviewed feedback endpoints."""

from fastapi import APIRouter, Depends

from app.ai.groq_client import get_groq_client
from app.core.security import AuthenticatedUser, get_current_user, require_roles
from app.guardrails.policy import ALLOWED_CATEGORIES, BLOCKED_CATEGORIES, POLICY_VERSION
from app.guardrails.rule_engine import get_guardrail_engine
from app.ml.prepare_intent_data import append_reviewed_example
from app.schemas.common import success_response
from app.schemas.guardrails import GuardrailCheckRequest, IntentFeedbackRequest

router = APIRouter(prefix="/guardrails", tags=["AI Safety & Guardrails"])


@router.post("/check")
async def check_message(
    payload: GuardrailCheckRequest,
    user: AuthenticatedUser = Depends(get_current_user),
):
    groq = get_groq_client()
    engine = get_guardrail_engine(groq)
    decision = await engine.evaluate_with_llm_fallback(
        message=payload.message,
        user_id=user.uid,
        module=payload.module,
        conversation_history=payload.conversation_history,
    )
    return success_response(data=decision.model_dump(), message="Guardrail evaluation completed")


@router.get("/policy")
async def get_policy(user: AuthenticatedUser = Depends(get_current_user)):
    return success_response(
        data={
            "policy_version": POLICY_VERSION,
            "allowed_categories": list(ALLOWED_CATEGORIES),
            "blocked_categories": list(BLOCKED_CATEGORIES),
        },
        message="Guardrail policy retrieved",
    )


@router.post("/feedback", status_code=201)
async def submit_reviewed_feedback(
    payload: IntentFeedbackRequest,
    user: AuthenticatedUser = Depends(require_roles("admin", "moderator")),
):
    """Append a reviewed example to intent_training.csv (admin/moderator only)."""
    append_reviewed_example(payload.text, payload.label.value.lower())
    return success_response(
        data={"added": True, "label": payload.label.value},
        message="Reviewed intent training example appended",
    )
