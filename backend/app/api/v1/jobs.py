"""Background job status and enqueue endpoints."""

from fastapi import APIRouter, Depends

from app.core.security import AuthenticatedUser, get_current_user
from app.database.supabase_client import SupabaseManager, get_supabase_manager
from app.schemas.common import success_response
from app.workers.job_queue import PersistentJobQueue

router = APIRouter(prefix="/jobs", tags=["Background Jobs"])


@router.get("/{job_id}")
async def get_job_status(
    job_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    queue = PersistentJobQueue(db=db)
    job = queue.get_job(user.uid, job_id)
    return success_response(data=job, message="Job status retrieved")
