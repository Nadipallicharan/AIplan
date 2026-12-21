"""Semester plan generation, retrieval, and missed-session rescheduling endpoints."""

from fastapi import APIRouter, Depends

from app.core.security import AuthenticatedUser, get_current_user
from app.database.supabase_client import SupabaseManager, get_supabase_manager
from app.schemas.common import success_response
from app.schemas.semester import RescheduleRequest, SemesterGenerateRequest
from app.services.planner_service import PlannerService

router = APIRouter(prefix="/semester", tags=["Semester Planner"])


@router.post("/sessions/{session_id}/complete")
def complete_session(
    session_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    """Completing one block must never move the remaining timetable."""
    from app.core.exceptions import ConflictError
    service = PlannerService(db=db)
    session = service.sessions.get_owned_or_404(session_id, user.uid)
    active = service.plans.get_current_for_user(user.uid)
    if not active or active["id"] != session["plan_id"]:
        raise ConflictError("Your timetable changed. Refresh to see the current plan.")
    if session["status"] != "completed":
        service.sessions.update(session_id, {"status": "completed"})
    return success_response(data={"completed": True})


@router.post("/generate", status_code=201)
def generate_semester_plan(
    payload: SemesterGenerateRequest,
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    service = PlannerService(db=db)
    result = service.generate_plan(user.uid, payload)
    return success_response(data=result, message="Semester timetable generated successfully")


@router.get("/current")
def get_current_plan(
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    service = PlannerService(db=db)
    result = service.get_current_plan(user.uid)
    return success_response(data=result, message="Current semester plan retrieved")


@router.post("/reschedule")
def reschedule_plan(
    payload: RescheduleRequest,
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    service = PlannerService(db=db)
    result = service.reschedule(user.uid, payload)
    return success_response(data=result, message="Missed sessions rescheduled in new plan version")
