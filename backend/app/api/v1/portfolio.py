"""Academic portfolio builder and PDF export endpoints."""

from typing import Optional

from fastapi import APIRouter, Depends, File, Form, Response, UploadFile

from app.core.security import AuthenticatedUser, get_current_user, validate_pdf_upload
from app.database.supabase_client import SupabaseManager, get_supabase_manager
from app.schemas.common import success_response
from app.schemas.features import PortfolioProjectRequest, PortfolioUpdateRequest
from app.services.portfolio_service import PortfolioService

router = APIRouter(prefix="/portfolio", tags=["Academic Portfolio"])


@router.get("")
async def get_portfolio(
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    service = PortfolioService(db=db)
    return success_response(data=service.get_portfolio(user.uid), message="Portfolio retrieved")


@router.put("")
async def update_portfolio(
    payload: PortfolioUpdateRequest,
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    service = PortfolioService(db=db)
    updated = service.update_portfolio(user.uid, payload.model_dump())
    return success_response(data=updated, message="Portfolio updated")


@router.post("/projects", status_code=201)
async def add_project(
    payload: PortfolioProjectRequest,
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    service = PortfolioService(db=db)
    project = service.add_project(user.uid, payload.model_dump())
    return success_response(data=project, message="Project added to portfolio")


@router.post("/certificates", status_code=201)
async def add_certificate(
    title: str = Form(...),
    issuer: str = Form(...),
    issue_date: Optional[str] = Form(default=None),
    file: Optional[UploadFile] = File(default=None),
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    filename: Optional[str] = None
    file_bytes: Optional[bytes] = None
    sha256: Optional[str] = None
    if file is not None:
        filename, file_bytes, sha256 = await validate_pdf_upload(file)
    service = PortfolioService(db=db)
    cert = service.add_certificate(
        owner_id=user.uid,
        title=title,
        issuer=issuer,
        issue_date=issue_date,
        filename=filename,
        file_bytes=file_bytes,
        sha256=sha256,
    )
    return success_response(data=cert, message="Certificate saved to portfolio")


@router.get("/export")
async def export_portfolio_pdf(
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    service = PortfolioService(db=db)
    pdf_bytes = service.export_pdf(user.uid)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": 'attachment; filename="academic_portfolio.pdf"'},
    )
