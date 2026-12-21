"""User profile, subjects, ML recommendations, and performance prediction endpoints."""

from fastapi import APIRouter, Depends

from app.core.security import AuthenticatedUser, get_current_user
from app.database.supabase_client import SupabaseManager, get_supabase_manager
from app.database.repositories.collections import (
    LearningProfileRepository,
    SubjectRepository,
    TopicRepository,
    UserRepository,
)
from app.ml.predictions import PerformancePredictor
from app.ml.recommendations import generate_study_recommendations
from app.schemas.auth import SubjectCreate, UserProfileUpdate
from app.schemas.common import success_response
from app.schemas.features import PerformancePredictRequest

router = APIRouter(prefix="/users", tags=["Users & Academic Management"])


@router.get("/profile")
async def get_profile(
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    users = UserRepository(db)
    profile = users.get_by_id(user.uid) or {
        "uid": user.uid,
        "email": user.email,
        "display_name": user.name,
        "role": user.role,
        "preferred_language": "English",
        "daily_study_goal_hours": 3.0,
        "subjects": [],
    }
    return success_response(data=profile, message="Profile retrieved")


@router.put("/profile")
async def update_profile(
    payload: UserProfileUpdate,
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    users = UserRepository(db)
    updates = {k: v for k, v in payload.model_dump().items() if v is not None}
    saved = users.upsert(user.uid, {"uid": user.uid, "email": user.email, **updates})
    return success_response(data=saved, message="Profile updated")


@router.post("/subjects", status_code=201)
async def add_subject(
    payload: SubjectCreate,
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    subjects = SubjectRepository(db)
    record = subjects.create({**payload.model_dump(), "owner_id": user.uid})
    return success_response(data=record, message="Subject added")


@router.get("/subjects")
async def list_subjects(
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    subjects = SubjectRepository(db)
    items, next_cursor = subjects.list_by_owner(user.uid, limit=50)
    return success_response(data={"items": items, "next_cursor": next_cursor}, message="Subjects retrieved")


@router.get("/recommendations")
async def get_recommendations(
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    topics_repo = TopicRepository(db)
    lp_repo = LearningProfileRepository(db)
    topics, _ = topics_repo.list_by_owner(user.uid, limit=100)
    profile = lp_repo.get_by_id(user.uid) or {}
    consistency = float(profile.get("study_consistency", 0.0))
    recs = generate_study_recommendations(topics, study_consistency=consistency)
    return success_response(data=recs, message="Study recommendations generated")


@router.post("/predict-performance")
async def predict_performance(
    payload: PerformancePredictRequest,
    user: AuthenticatedUser = Depends(get_current_user),
):
    predictor = PerformancePredictor()
    prediction = predictor.predict(payload.model_dump())
    return success_response(data=prediction, message="Performance projection calculated")
