"""Standard API response envelope and pagination models."""

from typing import Any, Generic, Optional, TypeVar

from pydantic import BaseModel, Field

T = TypeVar("T")


class APIErrorDetail(BaseModel):
    code: str
    details: Optional[Any] = None


class APIResponse(BaseModel, Generic[T]):
    success: bool = True
    message: str = "Operation completed successfully"
    data: Optional[T] = None
    error: Optional[APIErrorDetail] = None


class PaginatedData(BaseModel, Generic[T]):
    items: list[T]
    next_cursor: Optional[str] = None
    count: int


def success_response(
    data: Any = None,
    message: str = "Operation completed successfully",
) -> dict[str, Any]:
    """Build standardized success response dictionary."""
    return {
        "success": True,
        "message": message,
        "data": data,
        "error": None,
    }


class JobStatusResponse(BaseModel):
    job_id: str
    job_type: str
    status: str = Field(description="pending | running | completed | failed")
    attempts: int = 0
    result: Optional[dict[str, Any]] = None
    error: Optional[str] = None
    created_at: Optional[str] = None
    updated_at: Optional[str] = None
