"""Standalone worker entrypoint for processing persistent StudyMind AI background jobs."""

from __future__ import annotations

import asyncio

from app.core.config import get_settings
from app.core.logging import configure_logging, get_logger
from app.services.concept_map_service import ConceptMapService
from app.services.notes_service import NotesService
from app.services.report_service import ReportService
from app.services.syllabus_service import SyllabusService
from app.workers.job_queue import PersistentJobQueue

logger = get_logger("app.workers.runner")


def build_default_worker() -> PersistentJobQueue:
    queue = PersistentJobQueue()

    async def handle_syllabus_analysis(job: dict) -> dict:
        p = job["payload"]
        service = SyllabusService()
        return await service.analyze_syllabus(
            owner_id=job["owner_id"],
            syllabus_id=p.get("syllabus_id"),
            raw_text=p.get("raw_text"),
            subject_hint=p.get("subject_hint"),
        )

    async def handle_notes_generation(job: dict) -> dict:
        p = job["payload"]
        service = NotesService()
        return await service.generate_notes(
            owner_id=job["owner_id"],
            title=p["title"],
            subject=p["subject"],
            document_id=p.get("document_id"),
            source_text=p.get("source_text"),
            detail_level=p.get("detail_level", "structured"),
        )

    async def handle_concept_map(job: dict) -> dict:
        p = job["payload"]
        service = ConceptMapService()
        return await service.generate_concept_map(
            owner_id=job["owner_id"],
            subject=p["subject"],
            chapter=p.get("chapter"),
            topics=p.get("topics"),
            depth=p.get("depth", "overview"),
        )

    async def handle_report(job: dict) -> dict:
        p = job["payload"]
        service = ReportService()
        return service.generate_report(
            owner_id=job["owner_id"],
            period=p.get("period", "weekly"),
            start_date=p.get("start_date"),
            end_date=p.get("end_date"),
        )

    from app.api.v1.studio import index_note
    from app.database.supabase_client import get_supabase_manager
    queue.register("index_note", lambda job: index_note(job, get_supabase_manager()))
    queue.register("syllabus_analysis", handle_syllabus_analysis)
    queue.register("notes_generation", handle_notes_generation)
    queue.register("concept_map_generation", handle_concept_map)
    queue.register("academic_report", handle_report)
    return queue


async def run_worker_forever() -> None:
    settings = get_settings()
    configure_logging(debug=settings.debug)
    worker = build_default_worker()
    logger.info("StudyMind AI background worker started (poll=%ss)", settings.worker_poll_interval_seconds)
    while True:
        try:
            processed = await worker.run_pending_once()
            if processed == 0:
                await asyncio.sleep(settings.worker_poll_interval_seconds)
        except Exception as exc:
            logger.exception("Worker loop error: %s", exc)
            await asyncio.sleep(settings.worker_poll_interval_seconds)


if __name__ == "__main__":
    asyncio.run(run_worker_forever())

