"""Academic portfolio management with project tracking, certificate uploads, and PDF export."""

from __future__ import annotations

import uuid
from typing import Any, Optional

from app.database.supabase_client import SupabaseManager, get_supabase_manager
from app.database.repositories.collections import CertificateRepository, PortfolioRepository
from app.services.pdf_exporter import build_portfolio_pdf


class PortfolioService:
    def __init__(self, db: Optional[SupabaseManager] = None) -> None:
        self.db = db or get_supabase_manager()
        self.portfolios = PortfolioRepository(self.db)
        self.certificates = CertificateRepository(self.db)

    def _get_or_init_portfolio(self, owner_id: str) -> dict[str, Any]:
        existing = self.portfolios.get_by_id(owner_id)
        if existing:
            return existing
        return self.portfolios.create(
            {
                "owner_id": owner_id,
                "headline": "Student Academic Portfolio",
                "bio": "",
                "projects": [],
                "achievements": [],
                "assignments": [],
                "activities": [],
                "skills": [],
            },
            doc_id=owner_id,
        )

    def get_portfolio(self, owner_id: str) -> dict[str, Any]:
        portfolio = self._get_or_init_portfolio(owner_id)
        certs, _ = self.certificates.list_by_owner(owner_id, limit=50)
        return {**portfolio, "certificates": certs}

    def update_portfolio(self, owner_id: str, updates: dict[str, Any]) -> dict[str, Any]:
        self._get_or_init_portfolio(owner_id)
        clean = {k: v for k, v in updates.items() if v is not None}
        if not clean:
            return self.get_portfolio(owner_id)
        self.portfolios.update(owner_id, clean)
        return self.get_portfolio(owner_id)

    def add_project(self, owner_id: str, project: dict[str, Any]) -> dict[str, Any]:
        portfolio = self._get_or_init_portfolio(owner_id)
        projects = list(portfolio.get("projects", []))
        if len(projects) >= 100:
            projects = projects[-99:]
        new_project = {"id": str(uuid.uuid4()), **project}
        projects.append(new_project)
        self.portfolios.update(owner_id, {"projects": projects})
        return new_project

    def add_certificate(
        self,
        owner_id: str,
        title: str,
        issuer: str,
        issue_date: Optional[str] = None,
        filename: Optional[str] = None,
        file_bytes: Optional[bytes] = None,
        sha256: Optional[str] = None,
    ) -> dict[str, Any]:
        cert_id = str(uuid.uuid4())
        storage_path: Optional[str] = None
        if file_bytes and filename:
            storage_path = f"users/{owner_id}/certificates/{cert_id}_{filename}"
            self.db.upload_bytes(
                storage_path=storage_path,
                content=file_bytes,
                content_type="application/pdf",
                metadata={"owner_id": owner_id, "sha256": sha256 or ""},
            )
        return self.certificates.create(
            {
                "owner_id": owner_id,
                "title": title,
                "issuer": issuer,
                "issue_date": issue_date,
                "filename": filename,
                "storage_path": storage_path,
            },
            doc_id=cert_id,
        )

    def export_pdf(self, owner_id: str) -> bytes:
        portfolio = self._get_or_init_portfolio(owner_id)
        certs, _ = self.certificates.list_by_owner(owner_id, limit=100)
        return build_portfolio_pdf(portfolio, certs)
