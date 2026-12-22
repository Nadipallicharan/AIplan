"""Authentication verification and current user identity endpoints."""

import json

from fastapi import APIRouter, Body, Depends, Header, HTTPException

from app.core.security import AuthenticatedUser, get_current_user
from app.database.firebase import FirebaseManager, get_firebase_manager
from app.schemas.auth import TokenVerifyRequest
from app.schemas.common import success_response

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/verify")
async def verify_token(
    payload: TokenVerifyRequest | str | None = Body(default=None),
    authorization: str | None = Header(default=None),
    firebase: FirebaseManager = Depends(get_firebase_manager),
):
    """Verify a Firebase ID token sent in the JSON body or Authorization header."""
    token: str | None = None
    if authorization and authorization.lower().startswith("bearer "):
        token = authorization.split(" ", 1)[1].strip()
    if not token and isinstance(payload, TokenVerifyRequest):
        token = payload.id_token
    elif not token and isinstance(payload, str):
        raw = payload.strip()
        if raw.startswith("{"):
            try:
                parsed = json.loads(raw)
                if isinstance(parsed, dict) and isinstance(parsed.get("id_token"), str):
                    token = parsed["id_token"].strip()
            except json.JSONDecodeError:
                token = None
        else:
            token = raw
    if not token:
        raise HTTPException(status_code=422, detail="Missing Firebase ID token")
    try:
        decoded = firebase.verify_id_token(token)
    except Exception as exc:
        print(f"[AUTH VERIFY ERROR] {exc!r} cause={exc.__cause__!r}")
        raise
    return success_response(
        data={
            "uid": decoded.get("uid") or decoded.get("sub"),
            "email": decoded.get("email"),
            "name": decoded.get("name"),
            "email_verified": bool(decoded.get("email_verified", False)),
            "role": decoded.get("role", "student"),
        },
        message="Token verified successfully",
    )


@router.get("/me")
async def get_me(user: AuthenticatedUser = Depends(get_current_user)):
    """Return the authenticated student's token claims."""
    return success_response(data=user.model_dump(), message="Authenticated user retrieved")
