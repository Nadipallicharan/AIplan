"""Syllabus upload, analysis, retrieval, and review endpoints."""

from typing import Optional

from fastapi import APIRouter, Depends, File, Form, UploadFile

from app.core.security import AuthenticatedUser, get_current_user, validate_pdf_upload
from app.database.supabase_client import SupabaseManager, get_supabase_manager
from app.schemas.common import success_response
from app.schemas.semester import SyllabusAnalyzeRequest, SyllabusUpdateRequest
from app.services.syllabus_service import SyllabusService

router = APIRouter(prefix="/syllabus", tags=["Syllabus Analyzer"])


@router.post("/upload", status_code=201)
async def upload_syllabus(
    file: UploadFile = File(...),
    title: Optional[str] = Form(default=None),
    subject_hint: Optional[str] = Form(default=None),
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    safe_name, content, sha256 = await validate_pdf_upload(file)
    service = SyllabusService(db=db)
    record = service.upload_syllabus(
        owner_id=user.uid,
        filename=safe_name,
        content=content,
        sha256=sha256,
        title=title,
        subject_hint=subject_hint,
    )
    return success_response(data=record, message="Syllabus uploaded and text extracted")


@router.post("/analyze")
async def analyze_syllabus(
    payload: SyllabusAnalyzeRequest,
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    service = SyllabusService(db=db)
    result = await service.analyze_syllabus(
        owner_id=user.uid,
        syllabus_id=payload.syllabus_id,
        raw_text=payload.raw_text,
        subject_hint=payload.subject_hint,
    )
    return success_response(data=result, message="Syllabus analyzed successfully")


@router.get("/{syllabus_id}")
async def get_syllabus(
    syllabus_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    service = SyllabusService(db=db)
    record = service.get_syllabus(user.uid, syllabus_id)
    return success_response(data=record, message="Syllabus retrieved")


@router.put("/{syllabus_id}")
async def update_syllabus(
    syllabus_id: str,
    payload: SyllabusUpdateRequest,
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    service = SyllabusService(db=db)
    updated = service.update_syllabus(user.uid, syllabus_id, payload.subjects, payload.title)
    return success_response(data=updated, message="Syllabus updated after student review")
