"""StudyMind AI FastAPI application entrypoint."""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1 import (
    auth,
    coding,
    concept_maps,
    guardrails,
    jobs,
    notes,
    partners,
    portfolio,
    question_papers,
    reports,
    resources,
    rooms,
    semester,
    syllabus,
    tutor,
    users,
)
from app.api.v1 import studio, live, practice
from app.core.config import get_settings
from app.core.logging import configure_logging, get_logger
from app.middleware.error_handler import register_exception_handlers
from app.middleware.rate_limiter import RateLimitMiddleware
from app.middleware.request_logging import RequestLoggingMiddleware
from app.schemas.common import success_response

logger = get_logger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    configure_logging(debug=settings.debug)
    logger.info("Starting %s (%s)", settings.app_name, settings.app_env)
    yield
    logger.info("Shutting down %s", settings.app_name)


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=f"{settings.app_name} API",
        description=(
            "Production-oriented educational backend for StudyMind AI supporting "
            "React web and React Native mobile clients."
        ),
        version="1.0.0",
        docs_url="/docs",
        redoc_url="/redoc",
        lifespan=lifespan,
    )

    # Middleware (outermost executes first)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "X-Request-ID"],
    )
    app.add_middleware(
        RateLimitMiddleware,
        general_limit=settings.rate_limit_per_minute,
        ai_limit=settings.ai_rate_limit_per_minute,
    )
    app.add_middleware(RequestLoggingMiddleware)

    register_exception_handlers(app)

    # Public health endpoints
    @app.get("/", tags=["Health"])
    async def root():
        return success_response(
            data={"service": settings.app_name, "version": "1.0.0", "docs": "/docs"},
            message="StudyMind AI backend is running",
        )

    @app.get("/health", tags=["Health"])
    async def health():
        return success_response(
            data={"status": "healthy", "environment": settings.app_env},
            message="Service is healthy",
        )

    prefix = settings.api_v1_prefix
    for router_module in (
        auth,
        users,
        syllabus,
        semester,
        notes,
        rooms,
        concept_maps,
        coding,
        resources,
        portfolio,
        question_papers,
        partners,
        reports,
        tutor, studio, live, practice,
        guardrails,
        jobs,
    ):
        app.include_router(router_module.router, prefix=prefix)

    return app


app = create_app()

