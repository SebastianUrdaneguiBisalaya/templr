"""Errors raised by the Templr SDK.

Every error inherits from :class:`TemplrError` and carries a machine-readable
``code``. Errors returned by the API are :class:`APIError` subclasses chosen by
HTTP status, with the ``code``, ``message`` and ``issues`` sent by the API.
"""

from __future__ import annotations


class TemplrError(Exception):
    """Base class of every error raised by the SDK.

    Attributes:
        code: A machine-readable error code.
        message: A human-readable description of the error.
    """

    code: str
    message: str

    def __init__(self, message: str, *, code: str) -> None:
        """Creates an error with its message and code."""
        super().__init__(message)
        self.code = code
        self.message = message


class APIConnectionError(TemplrError):
    """The request could not reach the Templr server (DNS, TLS, refused connection...)."""

    def __init__(
        self, message: str = "Could not connect to the Templr API.", *, code: str = "connection_error"
    ) -> None:
        """Creates a connection error."""
        super().__init__(message, code=code)


class APITimeoutError(APIConnectionError):
    """The request took longer than the configured timeout."""

    def __init__(self, message: str = "The request to the Templr API timed out.") -> None:
        """Creates a timeout error."""
        super().__init__(message, code="timeout")


class UnexpectedResponseError(TemplrError):
    """The API answered with a success status but a body the SDK does not understand.

    This usually means the server runs a newer or older, incompatible version of the API.

    Attributes:
        status_code: The HTTP status of the response.
        body: The raw response body.
    """

    status_code: int
    body: str

    def __init__(self, message: str, *, status_code: int, body: str) -> None:
        """Creates an unexpected response error."""
        super().__init__(message, code="unexpected_response")
        self.status_code = status_code
        self.body = body


class UploadError(TemplrError):
    """The storage bucket rejected the file of an image upload.

    The bucket rejects files of another type or size than the ones the upload
    was started with, and uploads that expired.

    Attributes:
        status_code: The HTTP status of the bucket response.
        body: The raw response body.
    """

    status_code: int
    body: str

    def __init__(self, message: str, *, status_code: int, body: str) -> None:
        """Creates an upload error."""
        super().__init__(message, code="upload_failed")
        self.status_code = status_code
        self.body = body


class APIError(TemplrError):
    """The API answered with an error status.

    Attributes:
        status_code: The HTTP status of the response.
        code: The error code sent by the API, e.g. ``not_found`` or ``validation_error``;
            ``unknown_error`` when the response has no Templr error body.
        message: The error message sent by the API.
        issues: Every validation problem found; empty for other errors.
    """

    status_code: int
    issues: tuple[str, ...]

    def __init__(self, message: str, *, status_code: int, code: str, issues: tuple[str, ...] = ()) -> None:
        """Creates an API error."""
        super().__init__(message, code=code)
        self.status_code = status_code
        self.issues = issues

    def __str__(self) -> str:
        """Formats the error with its status and code."""
        return f"{self.status_code} {self.code}: {self.message}"


class BadRequestError(APIError):
    """400: the request is invalid (``invalid_input``, ``validation_error``)."""


class AuthenticationError(APIError):
    """401: the API key is missing, unknown or expired (``unauthorized``)."""


class PermissionDeniedError(APIError):
    """403: the API key scope does not allow this operation (``forbidden``)."""


class NotFoundError(APIError):
    """404: the resource does not exist or belongs to another workspace (``not_found``)."""


class ConflictError(APIError):
    """409: the resource is not in the expected state.

    E.g. the file is not uploaded yet (``upload_missing``), or another variable
    already has the new key (``conflict``).
    """


class PayloadTooLargeError(APIError):
    """413: the request body is too large (``payload_too_large``)."""


class UnprocessableEntityError(APIError):
    """422: the template document does not match the document model (``invalid_document``).

    ``issues`` lists every problem, each naming the block it is in.
    """


class RateLimitError(APIError):
    """429: the API key is over its rate limit (``rate_limited``).

    Attributes:
        retry_after: Seconds to wait before retrying, from the ``Retry-After`` header, when sent.
    """

    retry_after: int | None

    def __init__(
        self,
        message: str,
        *,
        status_code: int,
        code: str,
        issues: tuple[str, ...] = (),
        retry_after: int | None = None,
    ) -> None:
        """Creates a rate limit error."""
        super().__init__(message, status_code=status_code, code=code, issues=issues)
        self.retry_after = retry_after


class InternalServerError(APIError):
    """5xx: the server or its storage failed (``internal_error``, ``storage_error``, ``storage_not_configured``...)."""


__all__ = [
    "APIConnectionError",
    "APIError",
    "APITimeoutError",
    "AuthenticationError",
    "BadRequestError",
    "ConflictError",
    "InternalServerError",
    "NotFoundError",
    "PayloadTooLargeError",
    "PermissionDeniedError",
    "RateLimitError",
    "TemplrError",
    "UnexpectedResponseError",
    "UnprocessableEntityError",
    "UploadError",
]
