"""Smart notes generator and PDF export endpoints."""

from typing import Optional

from fastapi import APIRouter, Depends, File, Form, Query, Response, UploadFile

from app.core.security import AuthenticatedUser, get_current_user, validate_pdf_upload
from app.database.supabase_client import SupabaseManager, get_supabase_manager
from app.schemas.common import success_response
from app.schemas.features import NotesGenerateRequest
from app.services.notes_service import NotesService

router = APIRouter(prefix="/notes", tags=["Smart Notes"])


@router.post("/upload", status_code=201)
async def upload_notes_pdf(
    file: UploadFile = File(...),
    subject: str = Form(default="General"),
    title: Optional[str] = Form(default=None),
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    safe_name, content, sha256 = await validate_pdf_upload(file)
    service = NotesService(db=db)
    record = service.upload_document(
        owner_id=user.uid,
        filename=safe_name,
        content=content,
        sha256=sha256,
        subject=subject,
        title=title,
        index_for_rag=False,
    )
    return success_response(data=record, message="Document uploaded successfully")


@router.post("/generate", status_code=201)
async def generate_notes(
    payload: NotesGenerateRequest,
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    service = NotesService(db=db)
    note = await service.generate_notes(
        owner_id=user.uid,
        title=payload.title,
        subject=payload.subject,
        document_id=payload.document_id,
        source_text=payload.source_text,
        detail_level=payload.detail_level,
        include_revision_sheet=payload.include_revision_sheet,
    )
    return success_response(data=note, message="Study notes generated successfully")


@router.get("")
async def list_notes(
    limit: int = Query(default=20, ge=1, le=100),
    cursor: Optional[str] = Query(default=None),
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    service = NotesService(db=db)
    items, next_cursor = service.list_notes(user.uid, limit=limit, cursor=cursor)
    return success_response(
        data={"items": items, "next_cursor": next_cursor, "count": len(items)},
        message="Notes retrieved",
    )


@router.get("/{note_id}")
async def get_note(
    note_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    service = NotesService(db=db)
    note = service.get_note(user.uid, note_id)
    return success_response(data=note, message="Note retrieved")


@router.get("/{note_id}/export")
async def export_note_pdf(
    note_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    service = NotesService(db=db)
    filename, pdf_bytes = service.export_note_pdf(user.uid, note_id)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.delete("/{note_id}")
async def delete_note(
    note_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    service = NotesService(db=db)
    if service.get_note(user.uid, note_id).get("rag_indexed"):
        from app.rag.rag_service import RAGService
        service.rag = RAGService()
    result = service.delete_note(user.uid, note_id)
    return success_response(data=result, message="Note deleted")

