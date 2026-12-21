"""Concrete Supabase Postgres repositories for all StudyMind AI collections."""

from __future__ import annotations

from typing import Optional

from app.database.repositories.base import BaseRepository
from app.database.supabase_client import SupabaseManager


class UserRepository(BaseRepository):
    collection_name = "users"


class SubjectRepository(BaseRepository):
    collection_name = "subjects"


class TopicRepository(BaseRepository):
    collection_name = "topics"


class SyllabusRepository(BaseRepository):
    collection_name = "syllabuses"


class SemesterPlanRepository(BaseRepository):
    collection_name = "semester_plans"

    def get_current_for_user(self, owner_id: str) -> Optional[dict]:
        items, _ = self.list_where(
            filters=[("owner_id", "==", owner_id), ("is_current", "==", True)],
            limit=20,
        )
        if not items:
            return None
        items.sort(key=lambda item: int(item.get("version", 0)), reverse=True)
        return items[0]


class StudySessionRepository(BaseRepository):
    collection_name = "study_sessions"

    def all_for_plan(self, owner_id: str, plan_id: str) -> list[dict]:
        """Page by a unique, stable key, then sort the full timetable for display."""
        sessions = []
        cursor = None
        while True:
            items, cursor = self.list_where(
                filters=[("owner_id", "==", owner_id), ("plan_id", "==", plan_id)],
                order_by="id", descending=False, limit=100, cursor=cursor,
            )
            sessions.extend(items)
            if not cursor:
                return sorted(sessions, key=lambda s: (s["scheduled_date"], s.get("start_time","")))

    def list_for_plan(self, owner_id: str, plan_id: str, limit: int = 100) -> list[dict]:
        items, _ = self.list_where(
            filters=[("owner_id", "==", owner_id), ("plan_id", "==", plan_id)],
            order_by="scheduled_date",
            descending=False,
            limit=limit,
        )
        return items


class NotesRepository(BaseRepository):
    collection_name = "notes"


class StudyRoomRepository(BaseRepository):
    collection_name = "study_rooms"

    def find_by_code(self, invite_code: str) -> Optional[dict]:
        items, _ = self.list_where(
            filters=[("invite_code", "==", invite_code.upper())],
            limit=1,
        )
        return items[0] if items else None


class RoomMemberRepository(BaseRepository):
    collection_name = "room_members"

    def get_membership(self, room_id: str, user_id: str) -> Optional[dict]:
        doc_id = f"{room_id}_{user_id}"
        return self.get_by_id(doc_id)

    def upsert_membership(self, room_id: str, user_id: str, data: dict) -> dict:
        doc_id = f"{room_id}_{user_id}"
        payload = {**data, "room_id": room_id, "user_id": user_id}
        return self.upsert(doc_id, payload)

    def list_room_members(self, room_id: str, limit: int = 50) -> list[dict]:
        items, _ = self.list_where(filters=[("room_id", "==", room_id)], limit=limit)
        return items

    def list_user_rooms(self, user_id: str, limit: int = 50) -> list[dict]:
        items, _ = self.list_where(filters=[("user_id", "==", user_id)], limit=limit)
        return items


class RoomGoalRepository(BaseRepository):
    collection_name = "room_goals"

    def list_for_room(self, room_id: str, limit: int = 50) -> list[dict]:
        items, _ = self.list_where(
            filters=[("room_id", "==", room_id)],
            order_by="created_at",
            descending=True,
            limit=limit,
        )
        return items


class ConceptMapRepository(BaseRepository):
    collection_name = "concept_maps"


class CodingChallengeRepository(BaseRepository):
    collection_name = "coding_challenges"


class CodingSubmissionRepository(BaseRepository):
    collection_name = "coding_submissions"


class LearningResourceRepository(BaseRepository):
    collection_name = "learning_resources"


class PortfolioRepository(BaseRepository):
    collection_name = "portfolios"


class CertificateRepository(BaseRepository):
    collection_name = "certificates"


class QuestionPaperRepository(BaseRepository):
    collection_name = "question_papers"


class QuestionAnalysisRepository(BaseRepository):
    collection_name = "question_analysis"


class StudyPartnerProfileRepository(BaseRepository):
    collection_name = "study_partner_profiles"


class StudyMatchRepository(BaseRepository):
    collection_name = "study_matches"


class AcademicReportRepository(BaseRepository):
    collection_name = "academic_reports"


class AIConversationRepository(BaseRepository):
    collection_name = "ai_conversations"


class AIMessageRepository(BaseRepository):
    collection_name = "ai_messages"


class GuardrailLogRepository(BaseRepository):
    collection_name = "ai_guardrail_logs"


class LearningProfileRepository(BaseRepository):
    collection_name = "learning_profiles"


class NotificationRepository(BaseRepository):
    collection_name = "notifications"


class BackgroundJobRepository(BaseRepository):
    collection_name = "background_jobs"


class RepositoryBundle:
    """Convenience container providing typed repositories sharing a SupabaseManager."""

    def __init__(self, db: Optional[SupabaseManager] = None) -> None:
        self.users = UserRepository(db)
        self.subjects = SubjectRepository(db)
        self.topics = TopicRepository(db)
        self.syllabuses = SyllabusRepository(db)
        self.semester_plans = SemesterPlanRepository(db)
        self.study_sessions = StudySessionRepository(db)
        self.notes = NotesRepository(db)
        self.study_rooms = StudyRoomRepository(db)
        self.room_members = RoomMemberRepository(db)
        self.room_goals = RoomGoalRepository(db)
        self.concept_maps = ConceptMapRepository(db)
        self.coding_challenges = CodingChallengeRepository(db)
        self.coding_submissions = CodingSubmissionRepository(db)
        self.learning_resources = LearningResourceRepository(db)
        self.portfolios = PortfolioRepository(db)
        self.certificates = CertificateRepository(db)
        self.question_papers = QuestionPaperRepository(db)
        self.question_analysis = QuestionAnalysisRepository(db)
        self.study_partner_profiles = StudyPartnerProfileRepository(db)
        self.study_matches = StudyMatchRepository(db)
        self.academic_reports = AcademicReportRepository(db)
        self.ai_conversations = AIConversationRepository(db)
        self.ai_messages = AIMessageRepository(db)
        self.guardrail_logs = GuardrailLogRepository(db)
        self.learning_profiles = LearningProfileRepository(db)
        self.notifications = NotificationRepository(db)
        self.background_jobs = BackgroundJobRepository(db)
