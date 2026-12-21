"""Application exception hierarchy with structured API error codes."""

from typing import Any, Optional


class AppException(Exception):
    """Base application exception mapped to standardized API responses."""

    def __init__(
        self,
        message: str,
        code: str = "INTERNAL_ERROR",
        status_code: int = 500,
        details: Optional[Any] = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.code = code
        self.status_code = status_code
        self.details = details


class AuthenticationError(AppException):
    def __init__(self, message: str = "Authentication required", details: Optional[Any] = None) -> None:
        super().__init__(message=message, code="AUTHENTICATION_ERROR", status_code=401, details=details)


class AuthorizationError(AppException):
    def __init__(self, message: str = "You do not have permission to access this resource", details: Optional[Any] = None) -> None:
        super().__init__(message=message, code="AUTHORIZATION_ERROR", status_code=403, details=details)


class NotFoundError(AppException):
    def __init__(self, message: str = "Requested resource was not found", details: Optional[Any] = None) -> None:
        super().__init__(message=message, code="NOT_FOUND", status_code=404, details=details)


class ValidationError(AppException):
    def __init__(self, message: str = "Invalid request data", details: Optional[Any] = None) -> None:
        super().__init__(message=message, code="VALIDATION_ERROR", status_code=422, details=details)


class ConflictError(AppException):
    def __init__(self, message: str = "Resource conflict", details: Optional[Any] = None) -> None:
        super().__init__(message=message, code="CONFLICT", status_code=409, details=details)


class RateLimitError(AppException):
    def __init__(self, message: str = "Rate limit exceeded. Please try again later.", details: Optional[Any] = None) -> None:
        super().__init__(message=message, code="RATE_LIMIT_EXCEEDED", status_code=429, details=details)


class ConfigurationError(AppException):
    def __init__(self, message: str = "Required service is not configured", details: Optional[Any] = None) -> None:
        super().__init__(message=message, code="CONFIGURATION_ERROR", status_code=503, details=details)


class ExternalServiceError(AppException):
    def __init__(
        self,
        message: str = "An external service request failed",
        code: str = "EXTERNAL_SERVICE_ERROR",
        status_code: int = 502,
        details: Optional[Any] = None,
    ) -> None:
        super().__init__(message=message, code=code, status_code=status_code, details=details)


class GuardrailBlockedError(AppException):
    def __init__(
        self,
        message: str,
        category: str = "NON_EDUCATIONAL",
        details: Optional[Any] = None,
    ) -> None:
        super().__init__(
            message=message,
            code=f"GUARDRAIL_{category}",
            status_code=400,
            details=details or {"category": category},
        )
        self.category = category
