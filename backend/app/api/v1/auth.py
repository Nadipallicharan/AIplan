"""Authentication verification and current user identity endpoints."""

from fastapi import APIRouter, Depends

from app.core.security import AuthenticatedUser, get_current_user
from app.database.firebase import FirebaseManager, get_firebase_manager
from app.schemas.auth import TokenVerifyRequest
from app.schemas.common import success_response

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/verify")
async def verify_token(
    payload: TokenVerifyRequest,
    firebase: FirebaseManager = Depends(get_firebase_manager),
):
    """Verify a Firebase ID token sent by the web or mobile client."""
    decoded = firebase.verify_id_token(payload.id_token)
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
