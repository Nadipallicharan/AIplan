"""Smart learning resource finder endpoints."""

from typing import Optional

from fastapi import APIRouter, Depends, Query

from app.core.security import AuthenticatedUser, get_current_user
from app.database.supabase_client import SupabaseManager, get_supabase_manager
from app.schemas.common import success_response
from app.schemas.features import ResourceRecommendRequest, ResourceSaveRequest
from app.services.resource_service import ResourceService

router = APIRouter(prefix="/resources", tags=["Learning Resources"])


@router.post("/recommend")
async def recommend_resources(
    payload: ResourceRecommendRequest,
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    service = ResourceService(db=db)
    result = await service.recommend(
        owner_id=user.uid,
        subject=payload.subject,
        topic=payload.topic,
        difficulty=payload.difficulty,
        weak_areas=payload.weak_areas,
        preferred_types=payload.preferred_types,
    )
    return success_response(data=result, message="Learning resources recommended")


@router.get("")
async def list_saved_resources(
    limit: int = Query(default=20, ge=1, le=100),
    cursor: Optional[str] = Query(default=None),
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    service = ResourceService(db=db)
    items, next_cursor = service.list_saved(user.uid, limit=limit, cursor=cursor)
    return success_response(
        data={"items": items, "next_cursor": next_cursor, "count": len(items)},
        message="Saved resources retrieved",
    )


@router.post("/save", status_code=201)
async def save_resource(
    payload: ResourceSaveRequest,
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    service = ResourceService(db=db)
    saved = service.save_resource(user.uid, payload.model_dump())
    return success_response(data=saved, message="Resource saved to favorites")
