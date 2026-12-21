"""Automated academic report generator and PDF download endpoints."""

from fastapi import APIRouter, Depends, Response

from app.core.security import AuthenticatedUser, get_current_user
from app.database.supabase_client import SupabaseManager, get_supabase_manager
from app.schemas.common import success_response
from app.schemas.features import ReportGenerateRequest
from app.services.report_service import ReportService

router = APIRouter(prefix="/reports", tags=["Academic Reports"])


@router.get("/weekly")
async def get_weekly_report(
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    service = ReportService(db=db)
    report = service.generate_report(owner_id=user.uid, period="weekly", persist=False)
    return success_response(data=report, message="Weekly academic report calculated")


@router.get("/monthly")
async def get_monthly_report(
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    service = ReportService(db=db)
    report = service.generate_report(owner_id=user.uid, period="monthly", persist=False)
    return success_response(data=report, message="Monthly academic report calculated")


@router.post("/generate", status_code=201)
async def generate_report(
    payload: ReportGenerateRequest,
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    service = ReportService(db=db)
    report = service.generate_report(
        owner_id=user.uid,
        period=payload.period,
        start_date=payload.start_date,
        end_date=payload.end_date,
        include_recommendations=payload.include_recommendations,
        persist=True,
    )
    return success_response(data=report, message="Academic report generated and saved")


@router.get("/{report_id}/download")
async def download_report(
    report_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseManager = Depends(get_supabase_manager),
):
    service = ReportService(db=db)
    pdf_bytes = service.download_report_pdf(user.uid, report_id)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="academic_report_{report_id[:8]}.pdf"'},
    )
