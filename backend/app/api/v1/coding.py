"""AI Coding Practice Lab endpoints (isolated execution via Judge0)."""

from typing import Optional

from fastapi import APIRouter, Depends, Query

from app.core.security import AuthenticatedUser, get_current_user
from app.database.supabase_client import SupabaseManager, get_supabase_manager
from app.schemas.common import success_response
from app.schemas.features import (
    CodingExplainRequest,
    CodingGenerateRequest,
    CodingSubmitRequest,
)
from app.services.coding_service import CodingService

router = APIRouter(prefix="/coding", tags=["Coding Practice Lab"])


@router.get("/practice")
def practice(user: AuthenticatedUser = Depends(get_current_user),
             db: SupabaseManager = Depends(get_supabase_manager)):
    from app.services.problem_bank import BANK
    items = [{k:v for k,v in task.items() if k!="hidden_test_cases"} for task in BANK.values()]
    repo = CodingService(db=db).submissions
    progress = {}
    cursor = None
    while True:
        rows,cursor=repo.list_by_owner(user.uid, limit=100, cursor=cursor, order_by="id")
        for row in rows:
            entry=progress.setdefault(row["challenge_id"], {"attempts":0,"best":0})
            entry["attempts"]+=1
            entry["best"]=max(entry["best"],row["score"])
        if not cursor:
            break
    return success_response(data={"items":items,"progress":progress})


@router.post("/generate", status_code=201)
async def generate_challenge(
    payload: CodingGenerateRequest,
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    service = CodingService(db=db)
    challenge = await service.generate_challenge(
        owner_id=user.uid,
        topic=payload.topic,
        language=payload.language,
        difficulty=payload.difficulty,
    )
    return success_response(data=challenge, message="Coding challenge generated")


@router.post("/submit")
async def submit_code(
    payload: CodingSubmitRequest,
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    service = CodingService(db=db)
    if payload.provider=="wandbox":
        from app.services.coding_service import WandboxClient
        service.executor=WandboxClient()
    result = await service.submit_code(
        owner_id=user.uid,
        challenge_id=payload.challenge_id,
        language=payload.language,
        source_code=payload.source_code,
    )
    return success_response(data=result, message="Code executed and evaluated")


@router.get("/history")
async def get_coding_history(
    limit: int = Query(default=20, ge=1, le=100),
    cursor: Optional[str] = Query(default=None),
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    service = CodingService(db=db)
    items, next_cursor = service.get_history(user.uid, limit=limit, cursor=cursor)
    return success_response(
        data={"items": items, "next_cursor": next_cursor, "count": len(items)},
        message="Coding history retrieved",
    )


@router.post("/explain")
async def explain_code(
    payload: CodingExplainRequest,
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    service = CodingService(db=db)
    explanation = await service.explain_code(
        owner_id=user.uid,
        language=payload.language,
        source_code=payload.source_code,
        compiler_output=payload.compiler_output,
        question=payload.question,
    )
    return success_response(data=explanation, message="Code explanation generated")
