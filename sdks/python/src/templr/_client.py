"""The sync and async Templr clients."""

from __future__ import annotations

from types import TracebackType

import httpx
from pydantic import JsonValue, TypeAdapter

from ._transport import DEFAULT_TIMEOUT, ApiRequest, AsyncTransport, SyncTransport
from .resources import (
    AssetFolders,
    Assets,
    AsyncAssetFolders,
    AsyncAssets,
    AsyncAuditEvents,
    AsyncPayments,
    AsyncTemplates,
    AuditEvents,
    Payments,
    Templates,
)

_DOCUMENT = TypeAdapter(dict[str, JsonValue])
_OPENAPI_DOCUMENT = ApiRequest("GET", "/api/v1/openapi.json")


class Templr:
    """Client of the Templr REST API v1.

    Every request is scoped to the workspace of the API key. Use it as a
    context manager, or call :meth:`close` when done, to release connections.

    Example:
        >>> from templr import Templr
        >>> with Templr(api_key="tmpl_...", base_url="https://templr.example.com") as client:
        ...     email = client.templates.render("8f0c...", values={"name": "Ada"})

    Attributes:
        templates: List, get and render templates.
        assets: Upload, list, search, organize and delete images.
        asset_folders: List the folders of images.
        audit_events: Read the audit log; requires a key with the ``audit`` grant.
        payments: Read the payments of the workspace owner's subscription; requires a key with the ``billing`` grant.
    """

    templates: Templates
    assets: Assets
    asset_folders: AssetFolders
    audit_events: AuditEvents
    payments: Payments

    def __init__(
        self,
        *,
        api_key: str,
        base_url: str,
        timeout: float = DEFAULT_TIMEOUT,
        http_client: httpx.Client | None = None,
    ) -> None:
        """Creates a client.

        Args:
            api_key: A workspace API key. Keep it secret: never ship it to a browser or mobile app.
            base_url: The URL of your Templr instance, e.g. ``https://templr.example.com``.
            timeout: Seconds to wait for each request.
            http_client: An ``httpx.Client`` to send requests with (proxies, custom TLS...).
                The SDK does not close a client it did not create.

        Raises:
            ValueError: ``api_key`` is empty or ``base_url`` is not an http(s) URL.
        """
        self._transport = SyncTransport(api_key=api_key, base_url=base_url, timeout=timeout, http_client=http_client)
        self.templates = Templates(self._transport)
        self.assets = Assets(self._transport)
        self.asset_folders = AssetFolders(self._transport)
        self.audit_events = AuditEvents(self._transport)
        self.payments = Payments(self._transport)

    def get_openapi_document(self) -> dict[str, JsonValue]:
        """Gets the OpenAPI 3.1 document of the API served by this instance."""
        return self._transport.send(_OPENAPI_DOCUMENT, _DOCUMENT)

    def close(self) -> None:
        """Releases the connections of the client."""
        self._transport.close()

    def __enter__(self) -> Templr:
        """Returns the client."""
        return self

    def __exit__(
        self,
        exc_type: type[BaseException] | None,
        exc: BaseException | None,
        traceback: TracebackType | None,
    ) -> None:
        """Closes the client."""
        self.close()


class AsyncTemplr:
    """Async client of the Templr REST API v1; see :class:`Templr`.

    Example:
        >>> from templr import AsyncTemplr
        >>> async with AsyncTemplr(api_key="tmpl_...", base_url="https://templr.example.com") as client:
        ...     email = await client.templates.render("8f0c...", values={"name": "Ada"})

    Attributes:
        templates: List, get and render templates.
        assets: Upload, list, search, organize and delete images.
        asset_folders: List the folders of images.
        audit_events: Read the audit log; requires a key with the ``audit`` grant.
        payments: Read the payments of the workspace owner's subscription; requires a key with the ``billing`` grant.
    """

    templates: AsyncTemplates
    assets: AsyncAssets
    asset_folders: AsyncAssetFolders
    audit_events: AsyncAuditEvents
    payments: AsyncPayments

    def __init__(
        self,
        *,
        api_key: str,
        base_url: str,
        timeout: float = DEFAULT_TIMEOUT,
        http_client: httpx.AsyncClient | None = None,
    ) -> None:
        """Creates a client; see :class:`Templr` for the arguments.

        Raises:
            ValueError: ``api_key`` is empty or ``base_url`` is not an http(s) URL.
        """
        self._transport = AsyncTransport(api_key=api_key, base_url=base_url, timeout=timeout, http_client=http_client)
        self.templates = AsyncTemplates(self._transport)
        self.assets = AsyncAssets(self._transport)
        self.asset_folders = AsyncAssetFolders(self._transport)
        self.audit_events = AsyncAuditEvents(self._transport)
        self.payments = AsyncPayments(self._transport)

    async def get_openapi_document(self) -> dict[str, JsonValue]:
        """Gets the OpenAPI 3.1 document of the API served by this instance."""
        return await self._transport.send(_OPENAPI_DOCUMENT, _DOCUMENT)

    async def close(self) -> None:
        """Releases the connections of the client."""
        await self._transport.close()

    async def __aenter__(self) -> AsyncTemplr:
        """Returns the client."""
        return self

    async def __aexit__(
        self,
        exc_type: type[BaseException] | None,
        exc: BaseException | None,
        traceback: TracebackType | None,
    ) -> None:
        """Closes the client."""
        await self.close()
