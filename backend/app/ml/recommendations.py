"""Topic mastery estimation and adaptive study recommendation engine."""

from __future__ import annotations

from typing import Any


def estimate_topic_mastery(
    assessment_score: float,
    completion_ratio: float,
    revision_count: int,
    consistency_ratio: float,
) -> float:
    """Estimate topic mastery (0-100) from verified student activity metrics."""
    score_norm = max(0.0, min(100.0, assessment_score)) / 100.0
    comp_norm = max(0.0, min(1.0, completion_ratio))
    rev_norm = min(1.0, max(0, revision_count) / 3.0)
    cons_norm = max(0.0, min(1.0, consistency_ratio))
    mastery = (0.45 * score_norm) + (0.25 * comp_norm) + (0.15 * rev_norm) + (0.15 * cons_norm)
    return round(mastery * 100, 1)


def generate_study_recommendations(
    topics: list[dict[str, Any]],
    study_consistency: float = 0.0,
) -> dict[str, Any]:
    """Rank topics needing attention and produce actionable recommendations."""
    ranked: list[dict[str, Any]] = []
    for topic in topics:
        mastery = float(topic.get("mastery_score", 0.0))
        difficulty = int(topic.get("difficulty", 3))
        status = str(topic.get("status", "pending"))
        urgency = (100.0 - mastery) * 0.6 + (difficulty * 8.0) + (15.0 if status == "pending" else 0.0)
        action = "Revise briefly"
        if mastery < 40:
            action = "Study fundamentals + solve practice questions"
        elif mastery < 70:
            action = "Review notes and attempt timed quiz"
        ranked.append(
            {
                "topic": topic.get("name", "Topic"),
                "subject": topic.get("subject", "General"),
                "mastery_score": mastery,
                "difficulty": difficulty,
                "urgency_score": round(urgency, 1),
                "recommended_action": action,
            }
        )

    ranked.sort(key=lambda t: t["urgency_score"], reverse=True)
    tips: list[str] = []
    if study_consistency < 0.5:
        tips.append("Aim for shorter, consistent daily study blocks rather than sporadic cramming.")
    if ranked and ranked[0]["mastery_score"] < 50:
        tips.append(f"Start your next session with '{ranked[0]['topic']}' ({ranked[0]['subject']}).")
    if not tips:
        tips.append("Maintain your study rhythm and schedule periodic cumulative revisions.")

    return {
        "priority_topics": ranked[:10],
        "study_consistency": round(study_consistency * 100, 1),
        "tips": tips,
    }
