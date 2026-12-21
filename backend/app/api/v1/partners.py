"""AI Study Partner matching endpoints."""

from fastapi import APIRouter, Depends, Query

from app.core.exceptions import ValidationError
from app.core.security import AuthenticatedUser, get_current_user
from app.database.supabase_client import SupabaseManager, get_supabase_manager
from app.schemas.common import success_response
from app.schemas.features import PartnerActionRequest, PartnerProfileRequest
from app.services.partner_service import PartnerService

router = APIRouter(prefix="/partners", tags=["Study Partners"])


@router.post("/profile")
async def save_partner_profile(
    payload: PartnerProfileRequest,
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    service = PartnerService(db=db)
    profile = service.upsert_profile(user.uid, user.email, payload.model_dump())
    return success_response(data=profile, message="Study partner profile saved")


@router.get("/recommendations")
async def get_partner_recommendations(
    limit: int = Query(default=10, ge=1, le=50),
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    service = PartnerService(db=db)
    recs = service.get_recommendations(user.uid, limit=limit)
    return success_response(data={"items": recs, "count": len(recs)}, message="Partner recommendations retrieved")


@router.post("/request", status_code=201)
async def request_partner(
    payload: PartnerActionRequest,
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    if not payload.target_user_id:
        raise ValidationError("target_user_id is required")
    service = PartnerService(db=db)
    match = service.send_request(user.uid, payload.target_user_id, payload.message)
    return success_response(data=match, message="Study partner request sent")


@router.post("/accept")
async def accept_partner(
    payload: PartnerActionRequest,
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    if not payload.match_id:
        raise ValidationError("match_id is required")
    service = PartnerService(db=db)
    result = service.accept_request(user.uid, payload.match_id)
    return success_response(data=result, message="Study partner request accepted")
