"""Collaborative study room endpoints."""

from fastapi import APIRouter, Depends

from app.core.security import AuthenticatedUser, get_current_user
from app.database.supabase_client import SupabaseManager, get_supabase_manager
from app.schemas.common import success_response
from app.schemas.features import (
    RoomCreateRequest,
    RoomGoalCreateRequest,
    RoomInviteRequest,
    RoomJoinRequest,
)
from app.services.room_service import RoomService

router = APIRouter(prefix="/rooms", tags=["Study Rooms"])


@router.post("", status_code=201)
async def create_room(
    payload: RoomCreateRequest,
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    service = RoomService(db=db)
    room = service.create_room(
        owner_id=user.uid,
        name=payload.name,
        description=payload.description,
        subject=payload.subject,
        max_members=payload.max_members,
    )
    return success_response(data=room, message="Study room created")


@router.get("")
async def list_rooms(
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    service = RoomService(db=db)
    rooms = service.list_user_rooms(user.uid)
    for room in rooms:
        room.pop("live", None)
    return success_response(data={"items": rooms, "count": len(rooms)}, message="Study rooms retrieved")


@router.post("/join")
async def join_room(
    payload: RoomJoinRequest,
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    service = RoomService(db=db)
    result = service.join_room(user.uid, payload.invite_code)
    result["room"].pop("live", None)
    return success_response(data=result, message="Joined study room")


@router.post("/invite")
async def invite_to_room(
    payload: RoomInviteRequest,
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    service = RoomService(db=db)
    result = service.invite_info(user.uid, payload.room_id, payload.regenerate_code)
    return success_response(data=result, message="Invite code retrieved")


@router.get("/{room_id}")
async def get_room(
    room_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    service = RoomService(db=db)
    detail = service.get_room_detail(user.uid, room_id)
    detail["room"].pop("live", None)
    return success_response(data=detail, message="Study room details retrieved")


@router.post("/{room_id}/goals", status_code=201)
async def add_room_goal(
    room_id: str,
    payload: RoomGoalCreateRequest,
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    service = RoomService(db=db)
    goal = service.add_goal(
        user_id=user.uid,
        room_id=room_id,
        title=payload.title,
        description=payload.description,
        target_date=payload.target_date,
        shared_resource_url=payload.shared_resource_url,
    )
    return success_response(data=goal, message="Shared goal added")


@router.get("/{room_id}/progress")
async def get_room_progress(
    room_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    service = RoomService(db=db)
    progress = service.get_progress(user.uid, room_id)
    return success_response(data=progress, message="Room progress retrieved")
