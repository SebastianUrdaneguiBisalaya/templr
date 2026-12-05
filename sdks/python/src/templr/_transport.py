"""HTTP plumbing shared by the sync and async clients."""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass, field
from importlib.metadata import version
from typing import TypeVar
from urllib.parse import quote, urlsplit
from uuid import UUID

import httpx
from pydantic import BaseModel, JsonValue, TypeAdapter, ValidationError

from .errors import (
    APIConnectionError,
    APIError,
    APITimeoutError,
    AuthenticationError,
    BadRequestError,
    ConflictError,
    InternalServerError,
    NotFoundError,
    PayloadTooLargeError,
    PermissionDeniedError,
    RateLimitError,
    UnexpectedResponseError,
    UnprocessableEntityError,
    UploadError,
)

T = TypeVar("T")

API_KEY_HEADER = "x-api-key"
"""The header that carries the workspace API key."""

DEFAULT_TIMEOUT = 30.0
"""Seconds to wait for the API before raising :class:`~templr.errors.APITimeoutError`."""

USER_AGENT = f"templr-python/{version('templr')}"

QueryValue = str | int


@dataclass(frozen=True)
class FileUpload:
    """A file sent to a presigned storage form, outside the API."""

    url: str
    fields: Mapping[str, str]
    content: bytes
    content_type: str


@dataclass(frozen=True)
class ApiRequest:
    """One call to the API, independent of the sync or async client."""

    method: str
    path: str
    params: Mapping[str, QueryValue] = field(default_factory=dict)
    json: JsonValue = None


def path_id(value: str | UUID) -> str:
    """Formats an id for a URL path, escaping anything that is not a plain path segment."""
    return quote(str(value), safe="")


def query(**params: QueryValue | None) -> dict[str, QueryValue]:
    """Drops the parameters that were not given."""
    return {name: value for name, value in params.items() if value is not None}


def normalize_base_url(base_url: str) -> str:
    """Validates the base URL of a Templr instance and strips its trailing slash.

    Raises:
        ValueError: The URL is not an absolute ``http`` or ``https`` URL.
    """
    parts = urlsplit(base_url)
    if parts.scheme not in ("http", "https") or not parts.netloc:
        msg = f"base_url must be an absolute http(s) URL, got {base_url!r}"
        raise ValueError(msg)
    return base_url.rstrip("/")


def validate_api_key(api_key: str) -> str:
    """Rejects an empty API key.

    Raises:
        ValueError: The API key is empty.
    """
    if not api_key.strip():
        msg = "api_key must not be empty"
        raise ValueError(msg)
    return api_key


class _ErrorDetail(BaseModel):
    code: str
    message: str
    issues: list[str]


class _ErrorBody(BaseModel):
    error: _ErrorDetail


_STATUS_ERRORS: Mapping[int, type[APIError]] = {
    400: BadRequestError,
    401: AuthenticationError,
    403: PermissionDeniedError,
    404: NotFoundError,
    409: ConflictError,
    413: PayloadTooLargeError,
    422: UnprocessableEntityError,
    429: RateLimitError,
}


def _retry_after(response: httpx.Response) -> int | None:
    value = response.headers.get("retry-after")
    return int(value) if value is not None and value.isdigit() else None


def error_from_response(response: httpx.Response) -> APIError:
    """Builds the :class:`~templr.errors.APIError` subclass that matches an error response."""
    status = response.status_code
    try:
        detail = _ErrorBody.model_validate_json(response.content).error
        code, message, issues = detail.code, detail.message, tuple(detail.issues)
    except ValidationError:
        code, message, issues = "unknown_error", f"HTTP {status} response without a Templr error body.", ()

    error_class = _STATUS_ERRORS.get(status, InternalServerError if status >= 500 else APIError)  # noqa: PLR2004
    if error_class is RateLimitError:
        return RateLimitError(message, status_code=status, code=code, issues=issues, retry_after=_retry_after(response))
    return error_class(message, status_code=status, code=code, issues=issues)


def parse_response(response: httpx.Response, adapter: TypeAdapter[T]) -> T:
    """Returns the typed body of a success response, or raises the matching error.

    Raises:
        APIError: The API answered with an error status.
        UnexpectedResponseError: The body does not match the expected model.
    """
    if not response.is_success:
        raise error_from_response(response)
    try:
        return adapter.validate_json(response.content)
    except ValidationError as error:
        raise UnexpectedResponseError(
            f"The API response does not match the expected shape: {error}",
            status_code=response.status_code,
            body=response.text,
        ) from error


def check_upload(response: httpx.Response) -> None:
    """Raises :class:`~templr.errors.UploadError` when the bucket rejected the file."""
    if not response.is_success:
        raise UploadError(
            f"The storage bucket rejected the file with HTTP {response.status_code}.",
            status_code=response.status_code,
            body=response.text,
        )


class _BaseTransport:
    def __init__(self, *, api_key: str, base_url: str, timeout: float) -> None:
        self._base_url = normalize_base_url(base_url)
        self._headers = {
            API_KEY_HEADER: validate_api_key(api_key),
            "accept": "application/json",
            "user-agent": USER_AGENT,
        }
        self._timeout = timeout

    def _build(self, client: httpx.Client | httpx.AsyncClient, request: ApiRequest) -> httpx.Request:
        return client.build_request(
            request.method,
            f"{self._base_url}{request.path}",
            params=dict(request.params),
            json=request.json if request.method in ("POST", "PUT", "PATCH") else None,
            headers=self._headers,
            timeout=self._timeout,
        )

    def _build_upload(self, client: httpx.Client | httpx.AsyncClient, upload: FileUpload) -> httpx.Request:
        # The presigned form is for the bucket, not the API: it never carries the API key.
        return client.build_request(
            "POST",
            upload.url,
            data=dict(upload.fields),
            files={"file": ("file", upload.content, upload.content_type)},
            headers={"user-agent": USER_AGENT},
            timeout=self._timeout,
        )


class SyncTransport(_BaseTransport):
    """Sends requests with an :class:`httpx.Client`."""

    def __init__(self, *, api_key: str, base_url: str, timeout: float, http_client: httpx.Client | None) -> None:
        """Creates the transport; it owns the HTTP client only when none is given."""
        super().__init__(api_key=api_key, base_url=base_url, timeout=timeout)
        self._owns_client = http_client is None
        self._client = http_client if http_client is not None else httpx.Client()

    def send(self, request: ApiRequest, adapter: TypeAdapter[T]) -> T:
        """Sends a request and returns its typed body."""
        try:
            response = self._client.send(self._build(self._client, request))
        except httpx.TimeoutException as error:
            raise APITimeoutError from error
        except httpx.TransportError as error:
            raise APIConnectionError(f"Could not connect to the Templr API: {error}") from error
        return parse_response(response, adapter)

    def upload(self, upload: FileUpload) -> None:
        """Sends a file to a presigned storage form."""
        try:
            response = self._client.send(self._build_upload(self._client, upload))
        except httpx.TimeoutException as error:
            raise APITimeoutError("The upload to the storage bucket timed out.") from error
        except httpx.TransportError as error:
            raise APIConnectionError(f"Could not connect to the storage bucket: {error}") from error
        check_upload(response)

    def close(self) -> None:
        """Closes the HTTP client if the transport created it."""
        if self._owns_client:
            self._client.close()


class AsyncTransport(_BaseTransport):
    """Sends requests with an :class:`httpx.AsyncClient`."""

    def __init__(self, *, api_key: str, base_url: str, timeout: float, http_client: httpx.AsyncClient | None) -> None:
        """Creates the transport; it owns the HTTP client only when none is given."""
        super().__init__(api_key=api_key, base_url=base_url, timeout=timeout)
        self._owns_client = http_client is None
        self._client = http_client if http_client is not None else httpx.AsyncClient()

    async def send(self, request: ApiRequest, adapter: TypeAdapter[T]) -> T:
        """Sends a request and returns its typed body."""
        try:
            response = await self._client.send(self._build(self._client, request))
        except httpx.TimeoutException as error:
            raise APITimeoutError from error
        except httpx.TransportError as error:
            raise APIConnectionError(f"Could not connect to the Templr API: {error}") from error
        return parse_response(response, adapter)

    async def upload(self, upload: FileUpload) -> None:
        """Sends a file to a presigned storage form."""
        try:
            response = await self._client.send(self._build_upload(self._client, upload))
        except httpx.TimeoutException as error:
            raise APITimeoutError("The upload to the storage bucket timed out.") from error
        except httpx.TransportError as error:
            raise APIConnectionError(f"Could not connect to the storage bucket: {error}") from error
        check_upload(response)

    async def close(self) -> None:
        """Closes the HTTP client if the transport created it."""
        if self._owns_client:
            await self._client.aclose()
