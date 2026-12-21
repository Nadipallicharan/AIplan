"""Collaborative study rooms with unique invite codes, RBAC, shared goals, and participation tracking."""

from __future__ import annotations

import secrets
import string
from typing import Any, Optional

from app.core.exceptions import AuthorizationError, ConflictError, NotFoundError
from app.database.supabase_client import SupabaseManager
from app.database.repositories.collections import (
    RoomGoalRepository,
    RoomMemberRepository,
    StudyRoomRepository,
)


def generate_invite_code(length: int = 8) -> str:
    alphabet = string.ascii_uppercase + string.digits
    return "".join(secrets.choice(alphabet) for _ in range(length))


class RoomService:
    def __init__(self, db: Optional[SupabaseManager] = None) -> None:
        self.rooms = StudyRoomRepository(db)
        self.members = RoomMemberRepository(db)
        self.goals = RoomGoalRepository(db)

    def _require_member(self, room_id: str, user_id: str) -> dict[str, Any]:
        membership = self.members.get_membership(room_id, user_id)
        if not membership:
            raise AuthorizationError("You must be a member of this study room to access it")
        return membership

    def create_room(
        self,
        owner_id: str,
        name: str,
        description: str,
        subject: str,
        max_members: int = 25,
    ) -> dict[str, Any]:
        code = generate_invite_code()
        # Ensure uniqueness
        while self.rooms.find_by_code(code) is not None:
            code = generate_invite_code()

        room = self.rooms.create(
            {
                "owner_id": owner_id,
                "name": name,
                "description": description,
                "subject": subject,
                "invite_code": code,
                "max_members": max_members,
                "member_count": 1,
                "shared_resources_count": 0,
            }
        )
        self.members.upsert_membership(
            room["id"],
            owner_id,
            {"role": "owner", "contributions": 0, "goals_completed": 0},
        )
        return room

    def list_user_rooms(self, user_id: str) -> list[dict[str, Any]]:
        memberships = self.members.list_user_rooms(user_id, limit=50)
        results: list[dict[str, Any]] = []
        for mem in memberships:
            room = self.rooms.get_by_id(mem["room_id"])
            if room:
                results.append({**room, "my_role": mem.get("role", "member")})
        return results

    def join_room(self, user_id: str, invite_code: str) -> dict[str, Any]:
        room = self.rooms.find_by_code(invite_code.strip().upper())
        if not room:
            raise NotFoundError("Invalid study room invitation code")

        existing = self.members.get_membership(room["id"], user_id)
        if existing:
            return {"room": room, "membership": existing, "already_member": True}

        if int(room.get("member_count", 0)) >= int(room.get("max_members", 25)):
            raise ConflictError("Study room has reached maximum member capacity")

        membership = self.members.upsert_membership(
            room["id"],
            user_id,
            {"role": "member", "contributions": 0, "goals_completed": 0},
        )
        updated_room = self.rooms.update(room["id"], {"member_count": int(room.get("member_count", 0)) + 1})
        return {"room": updated_room, "membership": membership, "already_member": False}

    def invite_info(self, user_id: str, room_id: str, regenerate_code: bool = False) -> dict[str, Any]:
        room = self.rooms.get_or_404(room_id)
        membership = self._require_member(room_id, user_id)

        if regenerate_code:
            if membership.get("role") not in {"owner", "moderator"}:
                raise AuthorizationError("Only room owners or moderators can regenerate invite codes")
            new_code = generate_invite_code()
            while self.rooms.find_by_code(new_code) is not None:
                new_code = generate_invite_code()
            room = self.rooms.update(room_id, {"invite_code": new_code})

        return {"room_id": room_id, "invite_code": room["invite_code"]}

    def get_room_detail(self, user_id: str, room_id: str) -> dict[str, Any]:
        room = self.rooms.get_or_404(room_id)
        membership = self._require_member(room_id, user_id)
        members = self.members.list_room_members(room_id, limit=50)
        goals = self.goals.list_for_room(room_id, limit=50)
        return {
            "room": room,
            "my_role": membership.get("role", "member"),
            "members": members,
            "goals": goals,
        }

    def add_goal(
        self,
        user_id: str,
        room_id: str,
        title: str,
        description: str = "",
        target_date: Optional[str] = None,
        shared_resource_url: Optional[str] = None,
    ) -> dict[str, Any]:
        self.rooms.get_or_404(room_id)
        membership = self._require_member(room_id, user_id)

        goal = self.goals.create(
            {
                "room_id": room_id,
                "created_by": user_id,
                "title": title,
                "description": description,
                "target_date": target_date,
                "shared_resource_url": shared_resource_url,
                "completed_by": [],
                "status": "active",
            }
        )
        self.members.upsert_membership(
            room_id,
            user_id,
            {
                "role": membership.get("role", "member"),
                "contributions": int(membership.get("contributions", 0)) + 1,
                "goals_completed": int(membership.get("goals_completed", 0)),
            },
        )
        return goal

    def get_progress(self, user_id: str, room_id: str) -> dict[str, Any]:
        self.rooms.get_or_404(room_id)
        self._require_member(room_id, user_id)
        members = self.members.list_room_members(room_id, limit=100)
        goals = self.goals.list_for_room(room_id, limit=100)
        active_goals = sum(1 for g in goals if g.get("status") == "active")
        completed_goals = sum(1 for g in goals if g.get("status") == "completed")
        return {
            "room_id": room_id,
            "member_count": len(members),
            "total_goals": len(goals),
            "active_goals": active_goals,
            "completed_goals": completed_goals,
            "participation": [
                {
                    "user_id": m["user_id"],
                    "role": m.get("role", "member"),
                    "contributions": int(m.get("contributions", 0)),
                    "goals_completed": int(m.get("goals_completed", 0)),
                }
                for m in members
            ],
        }
