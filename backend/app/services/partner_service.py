"""AI study partner matching using a transparent weighted scoring algorithm."""

from __future__ import annotations

from typing import Any, Optional

from app.core.exceptions import AuthorizationError, ConflictError, NotFoundError, ValidationError
from app.database.supabase_client import SupabaseManager
from app.database.repositories.collections import StudyMatchRepository, StudyPartnerProfileRepository


def _jaccard(a: list[str], b: list[str]) -> float:
    sa = {item.strip().lower() for item in a if item.strip()}
    sb = {item.strip().lower() for item in b if item.strip()}
    if not sa or not sb:
        return 0.0
    return len(sa & sb) / len(sa | sb)


def compute_partner_match_score(user_profile: dict[str, Any], candidate: dict[str, Any]) -> dict[str, Any]:
    """Transparent weighted compatibility calculation across 6 academic dimensions."""
    subject_score = _jaccard(user_profile.get("subjects", []), candidate.get("subjects", []))
    goal_score = _jaccard(user_profile.get("academic_goals", []), candidate.get("academic_goals", []))
    time_score = _jaccard(
        user_profile.get("available_time_slots", []),
        candidate.get("available_time_slots", []),
    )
    lang_score = (
        1.0
        if str(user_profile.get("preferred_language", "")).strip().lower()
        == str(candidate.get("preferred_language", "")).strip().lower()
        else 0.0
    )
    style_score = (
        1.0
        if user_profile.get("learning_style") == candidate.get("learning_style")
        or "mixed" in {user_profile.get("learning_style"), candidate.get("learning_style")}
        else 0.3
    )
    # Complementary strengths: candidate's strengths cover user's weaknesses and vice versa
    comp_a = _jaccard(user_profile.get("weaknesses", []), candidate.get("strengths", []))
    comp_b = _jaccard(candidate.get("weaknesses", []), user_profile.get("strengths", []))
    complementary_score = min(1.0, (comp_a + comp_b) / 2.0 + (0.2 if (comp_a > 0 or comp_b > 0) else 0.0))

    weights = {
        "subjects": 0.30,
        "goals": 0.15,
        "availability": 0.20,
        "language": 0.15,
        "learning_style": 0.08,
        "complementary_strengths": 0.12,
    }
    breakdown = {
        "subjects": round(subject_score, 3),
        "goals": round(goal_score, 3),
        "availability": round(time_score, 3),
        "language": round(lang_score, 3),
        "learning_style": round(style_score, 3),
        "complementary_strengths": round(complementary_score, 3),
    }
    weighted_total = sum(breakdown[k] * weights[k] for k in weights)
    return {
        "match_score": round(weighted_total * 100, 1),
        "breakdown": breakdown,
        "weights": weights,
    }


def _public_profile_view(profile: dict[str, Any], reveal_contact: bool = False) -> dict[str, Any]:
    data = {
        "user_id": profile.get("owner_id") or profile.get("id"),
        "display_name": profile.get("display_name", "Student"),
        "subjects": profile.get("subjects", []),
        "academic_goals": profile.get("academic_goals", []),
        "available_time_slots": profile.get("available_time_slots", []),
        "preferred_language": profile.get("preferred_language", "English"),
        "learning_style": profile.get("learning_style", "mixed"),
        "strengths": profile.get("strengths", []),
        "bio": profile.get("bio", ""),
    }
    if reveal_contact and profile.get("share_contact_after_accept"):
        data["email"] = profile.get("email")
    return data


class PartnerService:
    def __init__(self, db: Optional[SupabaseManager] = None) -> None:
        self.profiles = StudyPartnerProfileRepository(db)
        self.matches = StudyMatchRepository(db)

    def upsert_profile(self, user_id: str, email: Optional[str], payload: dict[str, Any]) -> dict[str, Any]:
        return self.profiles.upsert(
            user_id,
            {
                **payload,
                "owner_id": user_id,
                "email": email,
                "active": True,
            },
        )

    def get_recommendations(self, user_id: str, limit: int = 10) -> list[dict[str, Any]]:
        my_profile = self.profiles.get_by_id(user_id)
        if not my_profile:
            raise NotFoundError("Create a study partner profile first before requesting recommendations")

        candidates, _ = self.profiles.list_where(filters=[("active", "==", True)], limit=100)
        scored: list[dict[str, Any]] = []
        for candidate in candidates:
            cand_id = candidate.get("owner_id") or candidate.get("id")
            if cand_id == user_id:
                continue
            score_info = compute_partner_match_score(my_profile, candidate)
            scored.append(
                {
                    "partner": _public_profile_view(candidate, reveal_contact=False),
                    **score_info,
                }
            )
        scored.sort(key=lambda item: item["match_score"], reverse=True)
        return scored[: max(1, min(limit, 50))]

    def send_request(self, requester_id: str, target_user_id: str, message: Optional[str] = None) -> dict[str, Any]:
        if requester_id == target_user_id:
            raise ValidationError("You cannot send a study partner request to yourself")
        my_profile = self.profiles.get_by_id(requester_id)
        target_profile = self.profiles.get_by_id(target_user_id)
        if not my_profile or not target_profile:
            raise NotFoundError("Both users must have study partner profiles")

        match_id = "_".join(sorted([requester_id, target_user_id]))
        existing = self.matches.get_by_id(match_id)
        if existing and existing.get("status")=="pending":
            raise ConflictError("An invitation already exists. Check your connections.")
        if existing and existing.get("status") == "accepted":
            raise ConflictError("You are already matched with this study partner")

        score_info = compute_partner_match_score(my_profile, target_profile)
        return self.matches.upsert(
            match_id,
            {
                "requester_id": requester_id,
                "recipient_id": target_user_id,
                "participants": sorted([requester_id, target_user_id]),
                "status": "pending",
                "message": message or "",
                "match_score": score_info["match_score"],
                "breakdown": score_info["breakdown"],
            },
        )

    def accept_request(self, user_id: str, match_id: str) -> dict[str, Any]:
        match = self.matches.get_or_404(match_id)
        if match.get("recipient_id") != user_id:
            raise AuthorizationError("Only the recipient can accept a study partner request")
        updated = self.matches.update(match_id, {"status": "accepted"})
        requester_profile = self.profiles.get_by_id(match["requester_id"]) or {}
        return {
            "match": updated,
            "partner": _public_profile_view(requester_profile, reveal_contact=True),
        }
