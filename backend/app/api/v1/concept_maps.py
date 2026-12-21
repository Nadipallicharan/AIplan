"""AI Concept Map endpoints compatible with React Flow."""

from typing import Optional

from fastapi import APIRouter, Depends, Query

from app.core.security import AuthenticatedUser, get_current_user
from app.database.supabase_client import SupabaseManager, get_supabase_manager
from app.schemas.common import success_response
from app.schemas.features import ConceptMapGenerateRequest
from app.services.concept_map_service import ConceptMapService

router = APIRouter(prefix="/concept-maps", tags=["Concept Maps"])


@router.post("/generate", status_code=201)
async def generate_concept_map(
    payload: ConceptMapGenerateRequest,
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    service = ConceptMapService(db=db)
    cmap = await service.generate_concept_map(
        owner_id=user.uid,
        subject=payload.subject,
        chapter=payload.chapter,
        topics=payload.topics,
        depth=payload.depth,
    )
    return success_response(data=cmap, message="Concept map generated")


@router.get("")
async def list_concept_maps(
    limit: int = Query(default=20, ge=1, le=100),
    cursor: Optional[str] = Query(default=None),
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    service = ConceptMapService(db=db)
    items, next_cursor = service.list_maps(user.uid, limit=limit, cursor=cursor)
    return success_response(
        data={"items": items, "next_cursor": next_cursor, "count": len(items)},
        message="Concept maps retrieved",
    )


@router.get("/{map_id}")
async def get_concept_map(
    map_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    service = ConceptMapService(db=db)
    cmap = service.get_map(user.uid, map_id)
    return success_response(data=cmap, message="Concept map retrieved")
