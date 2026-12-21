"""Schemas for notes, concept maps, coding lab, resources, portfolio, papers, rooms, partners, reports, tutor."""

from typing import Any, Literal, Optional

from pydantic import BaseModel, Field, model_validator


# --- Smart Notes ---
class NotesGenerateRequest(BaseModel):
    document_id: Optional[str] = None
    source_text: Optional[str] = Field(default=None, max_length=100000)
    title: str = Field(..., min_length=1, max_length=200)
    subject: str = Field(..., min_length=1, max_length=120)
    detail_level: Literal["concise", "structured", "detailed"] = "structured"
    include_revision_sheet: bool = True


# --- Collaborative Study Rooms ---
class RoomCreateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    description: str = Field(default="", max_length=500)
    subject: str = Field(..., min_length=1, max_length=120)
    max_members: int = Field(default=25, ge=2, le=200)


class RoomJoinRequest(BaseModel):
    invite_code: str = Field(..., min_length=4, max_length=20)


class RoomInviteRequest(BaseModel):
    room_id: str = Field(..., min_length=1)
    regenerate_code: bool = False


class RoomGoalCreateRequest(BaseModel):
    title: str = Field(..., min_length=2, max_length=200)
    description: str = Field(default="", max_length=500)
    target_date: Optional[str] = None
    shared_resource_url: Optional[str] = Field(default=None, max_length=500)


# --- Concept Maps ---
class ConceptMapNode(BaseModel):
    id: str = Field(..., min_length=1, max_length=64)
    label: str = Field(..., min_length=1, max_length=160)
    type: str = Field(default="concept", max_length=40)
    position: Optional[dict[str, float]] = None
    data: dict[str, Any] = Field(default_factory=dict)


class ConceptMapEdge(BaseModel):
    id: Optional[str] = None
    source: str = Field(..., min_length=1, max_length=64)
    target: str = Field(..., min_length=1, max_length=64)
    label: str = Field(default="relates to", max_length=80)


class ConceptMapGenerateRequest(BaseModel):
    subject: str = Field(..., min_length=1, max_length=150)
    chapter: Optional[str] = Field(default=None, max_length=150)
    topics: list[str] = Field(default_factory=list, max_length=40)
    depth: Literal["overview", "detailed"] = "overview"


class ConceptMapPayload(BaseModel):
    nodes: list[ConceptMapNode] = Field(..., min_length=1)
    edges: list[ConceptMapEdge] = Field(default_factory=list)

    @model_validator(mode="after")
    def validate_graph(self) -> "ConceptMapPayload":
        node_ids = {n.id for n in self.nodes}
        if len(node_ids) != len(self.nodes):
            raise ValueError("Duplicate node IDs detected in concept map")
        for edge in self.edges:
            if edge.source not in node_ids or edge.target not in node_ids:
                raise ValueError(f"Edge references unknown node: {edge.source} -> {edge.target}")
        return self


# --- Coding Practice Lab ---
SupportedLanguage = Literal["python", "java", "c", "cpp"]


class CodingGenerateRequest(BaseModel):
    topic: str = Field(..., min_length=1, max_length=150)
    language: SupportedLanguage = "python"
    difficulty: Literal["beginner", "intermediate", "advanced"] = "intermediate"


class CodingSubmitRequest(BaseModel):
    provider: Literal["judge0","wandbox"]="judge0"
    challenge_id: str = Field(..., min_length=1)
    language: SupportedLanguage
    source_code: str = Field(..., min_length=1, max_length=50000)


class CodingExplainRequest(BaseModel):
    language: SupportedLanguage
    source_code: str = Field(..., min_length=1, max_length=50000)
    compiler_output: Optional[str] = Field(default=None, max_length=5000)
    question: Optional[str] = Field(default=None, max_length=1000)


# --- Learning Resource Finder ---
class ResourceRecommendRequest(BaseModel):
    subject: str = Field(..., min_length=1, max_length=150)
    topic: str = Field(..., min_length=1, max_length=200)
    difficulty: Literal["beginner", "intermediate", "advanced"] = "intermediate"
    weak_areas: list[str] = Field(default_factory=list, max_length=10)
    preferred_types: list[str] = Field(default_factory=list, max_length=10)


class ResourceSaveRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    subject: str = Field(..., min_length=1, max_length=120)
    topic: str = Field(..., min_length=1, max_length=150)
    resource_type: str = Field(default="article", max_length=50)
    difficulty: str = Field(default="intermediate", max_length=30)
    url: Optional[str] = Field(default=None, max_length=500)
    description: str = Field(default="", max_length=1000)


# --- Academic Portfolio ---
class PortfolioProjectRequest(BaseModel):
    title: str = Field(..., min_length=2, max_length=150)
    description: str = Field(..., min_length=5, max_length=2000)
    subject: Optional[str] = Field(default=None, max_length=120)
    technologies: list[str] = Field(default_factory=list, max_length=20)
    repo_url: Optional[str] = Field(default=None, max_length=500)
    completed_date: Optional[str] = None


class PortfolioUpdateRequest(BaseModel):
    headline: Optional[str] = Field(default=None, max_length=200)
    bio: Optional[str] = Field(default=None, max_length=1500)
    achievements: Optional[list[str]] = Field(default=None, max_length=50)
    assignments: Optional[list[dict[str, Any]]] = Field(default=None, max_length=50)
    activities: Optional[list[str]] = Field(default=None, max_length=50)
    skills: Optional[list[str]] = Field(default=None, max_length=50)


# --- Question Papers ---
class QuestionPaperAnalyzeRequest(BaseModel):
    paper_id: str = Field(..., min_length=1)
    subject_hint: Optional[str] = Field(default=None, max_length=150)


# --- Study Partner Matching ---
class PartnerProfileRequest(BaseModel):
    display_name: str = Field(..., min_length=2, max_length=100)
    subjects: list[str] = Field(..., min_length=1, max_length=20)
    academic_goals: list[str] = Field(default_factory=list, max_length=10)
    available_time_slots: list[str] = Field(default_factory=list, max_length=20)
    preferred_language: str = Field(default="English", max_length=40)
    learning_style: Literal["visual", "reading", "practice", "discussion", "mixed"] = "mixed"
    strengths: list[str] = Field(default_factory=list, max_length=15)
    weaknesses: list[str] = Field(default_factory=list, max_length=15)
    share_contact_after_accept: bool = True
    bio: str = Field(default="", max_length=400)


class PartnerActionRequest(BaseModel):
    target_user_id: Optional[str] = None
    match_id: Optional[str] = None
    message: Optional[str] = Field(default=None, max_length=300)


# --- Reports ---
class ReportGenerateRequest(BaseModel):
    period: Literal["weekly", "monthly", "custom"] = "weekly"
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    include_recommendations: bool = True


# --- AI Tutor & RAG ---
class TutorChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=4000)
    conversation_id: Optional[str] = None
    document_ids: list[str] = Field(default_factory=list, max_length=10)
    subject: Optional[str] = Field(default=None, max_length=120)
    knowledge_level: Literal["beginner", "intermediate", "advanced"] = "intermediate"
    use_rag: bool = True
    language: Literal["English", "Telugu", "Hindi", "Tamil", "Spanish", "French"] = "English"
    mode: Literal["deep", "quick", "exam", "beginner", "coding", "revision", "viva", "socratic", "documents", "interview"] = "deep"


class QuizGenerateRequest(BaseModel):
    topic: str = Field(..., min_length=2, max_length=200)
    subject: Optional[str] = Field(default=None, max_length=120)
    num_questions: int = Field(default=5, ge=1, le=20)
    difficulty: Literal["easy", "medium", "hard"] = "medium"


# --- ML ---
class PerformancePredictRequest(BaseModel):
    study_hours_per_week: float = Field(..., ge=0.0, le=80.0)
    attendance_rate: float = Field(..., ge=0.0, le=100.0)
    avg_quiz_score: float = Field(..., ge=0.0, le=100.0)
    topic_completion_rate: float = Field(..., ge=0.0, le=100.0)
    revision_sessions_completed: int = Field(default=0, ge=0, le=200)
    previous_exam_score: Optional[float] = Field(default=None, ge=0.0, le=100.0)
