"""Previous question paper upload and analysis endpoints."""

from typing import Optional

from fastapi import APIRouter, Depends, File, Form, UploadFile

from app.core.security import AuthenticatedUser, get_current_user, validate_pdf_upload
from app.database.supabase_client import SupabaseManager, get_supabase_manager
from app.schemas.common import success_response
from app.schemas.features import QuestionPaperAnalyzeRequest
from app.services.question_paper_service import QuestionPaperService

router = APIRouter(prefix="/question-papers", tags=["Question Papers"])


@router.post("/upload", status_code=201)
async def upload_question_paper(
    file: UploadFile = File(...),
    subject: str = Form(default="General"),
    exam_year: Optional[int] = Form(default=None),
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    safe_name, content, sha256 = await validate_pdf_upload(file)
    service = QuestionPaperService(db=db)
    record = service.upload_paper(
        owner_id=user.uid,
        filename=safe_name,
        content=content,
        sha256=sha256,
        subject=subject,
        exam_year=exam_year,
    )
    return success_response(data=record, message="Question paper uploaded")


@router.post("/analyze")
async def analyze_question_paper(
    payload: QuestionPaperAnalyzeRequest,
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    service = QuestionPaperService(db=db)
    analysis = await service.analyze_paper(
        owner_id=user.uid,
        paper_id=payload.paper_id,
        subject_hint=payload.subject_hint,
    )
    return success_response(data=analysis, message="Question paper analyzed")


@router.get("/{paper_id}/analysis")
async def get_question_paper_analysis(
    paper_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    service = QuestionPaperService(db=db)
    analysis = service.get_analysis(user.uid, paper_id)
    return success_response(data=analysis, message="Question paper analysis retrieved")
