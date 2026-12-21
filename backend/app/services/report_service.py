"""Automated academic report generator producing metrics and downloadable ReportLab PDFs."""

from __future__ import annotations

from collections import defaultdict
from datetime import date, timedelta
from typing import Any, Optional

from app.database.supabase_client import SupabaseManager
from app.database.repositories.collections import (
    AcademicReportRepository,
    SemesterPlanRepository,
    CodingSubmissionRepository,
    StudySessionRepository,
)
from app.services.pdf_exporter import build_academic_report_pdf


class ReportService:
    def __init__(self, db: Optional[SupabaseManager] = None) -> None:
        self.reports = AcademicReportRepository(db)
        self.sessions = StudySessionRepository(db)
        self.plans = SemesterPlanRepository(db)
        self.submissions = CodingSubmissionRepository(db)

    def _compute_date_window(
        self,
        period: str,
        start_date: Optional[str] = None,
        end_date: Optional[str] = None,
    ) -> tuple[str, str]:
        if start_date and end_date:
            return start_date, end_date
        today = date.today()
        if period == "monthly":
            return (today - timedelta(days=30)).isoformat(), today.isoformat()
        return (today - timedelta(days=7)).isoformat(), today.isoformat()

    def generate_report(
        self,
        owner_id: str,
        period: str = "weekly",
        start_date: Optional[str] = None,
        end_date: Optional[str] = None,
        include_recommendations: bool = True,
        persist: bool = True,
    ) -> dict[str, Any]:
        win_start, win_end = self._compute_date_window(period, start_date, end_date)
        active = self.plans.get_current_for_user(owner_id)
        if active:
            all_sessions = self.sessions.all_for_plan(owner_id, active["id"])
        else:
            all_sessions, _ = self.sessions.list_by_owner(owner_id, limit=100, order_by="scheduled_date")
        filtered_sessions = [
            s
            for s in all_sessions
            if win_start <= str(s.get("scheduled_date", "")) <= win_end
        ]

        completed = [s for s in filtered_sessions if s.get("status") == "completed"]
        missed = [s for s in filtered_sessions if s.get("status") in {"missed", "rescheduled"}]
        total_minutes = sum(int(s.get("duration_minutes", 0)) for s in completed)
        total_hours = round(total_minutes / 60.0, 2)

        rev_sessions = [s for s in filtered_sessions if s.get("session_type") == "revision"]
        rev_completed = sum(1 for s in rev_sessions if s.get("status") == "completed")
        rev_consistency = round((rev_completed / len(rev_sessions)) * 100, 1) if rev_sessions else 0.0

        completion_rate = (
            round((len(completed) / len(filtered_sessions)) * 100, 1)
            if filtered_sessions
            else 0.0
        )

        # Subject-wise rollup
        by_subject: dict[str, dict[str, Any]] = defaultdict(lambda: {"minutes": 0, "total": 0, "completed": 0})
        for s in filtered_sessions:
            subj = str(s.get("subject", "General"))
            by_subject[subj]["total"] += 1
            if s.get("status") == "completed":
                by_subject[subj]["completed"] += 1
                by_subject[subj]["minutes"] += int(s.get("duration_minutes", 0))

        subject_performance = [
            {
                "subject": subj,
                "hours": round(stats["minutes"] / 60.0, 2),
                "total": stats["total"],
                "completed": stats["completed"],
                "completion_rate": round((stats["completed"] / stats["total"]) * 100, 1) if stats["total"] else 0.0,
            }
            for subj, stats in sorted(by_subject.items())
        ]

        # Assessment scores from coding submissions in period
        submissions, _ = self.submissions.list_by_owner(owner_id, limit=100)
        scores = [
            float(sub.get("score", 0.0))
            for sub in submissions
            if win_start <= str(sub.get("created_at", ""))[:10] <= win_end
        ]
        avg_score = round(sum(scores) / len(scores), 1) if scores else None

        recommendations: list[str] = []
        if include_recommendations:
            if not filtered_sessions:
                recommendations.append("Generate a semester study plan to begin tracking daily sessions and progress.")
            elif completion_rate < 60:
                recommendations.append("Your session completion rate is below 60%. Consider shorter 45-minute sessions or adjusting daily capacity.")
            if missed:
                recommendations.append(f"You have {len(missed)} missed/rescheduled session(s). Use the reschedule endpoint to redistribute them without losing completed work.")
            if rev_sessions and rev_consistency < 70:
                recommendations.append("Increase consistency on weekly revision sessions to strengthen long-term retention.")
            weak_subjects = [p["subject"] for p in subject_performance if p["completion_rate"] < 50]
            if weak_subjects:
                recommendations.append(f"Prioritize low-completion subjects: {', '.join(weak_subjects[:3])}.")
            if not recommendations:
                recommendations.append("Strong study consistency! Continue balancing new topics with weekly revision.")

        report_data = {
            "owner_id": owner_id,
            "period": period,
            "start_date": win_start,
            "end_date": win_end,
            "metrics": {
                "total_study_hours": total_hours,
                "completed_sessions": len(completed),
                "missed_sessions": len(missed),
                "total_scheduled_sessions": len(filtered_sessions),
                "topic_completion_rate": completion_rate,
                "average_assessment_score": avg_score,
                "revision_consistency": rev_consistency,
            },
            "subject_performance": subject_performance,
            "recommendations": recommendations,
        }
        if persist:
            return self.reports.create(report_data)
        return report_data

    def download_report_pdf(self, owner_id: str, report_id: str) -> bytes:
        report = self.reports.get_owned_or_404(report_id, owner_id)
        return build_academic_report_pdf(report)
