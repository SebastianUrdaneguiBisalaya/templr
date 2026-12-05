"""The ``audit_events`` resource: read the workspace audit log."""

from __future__ import annotations

from collections.abc import AsyncIterator, Iterator

from pydantic import TypeAdapter

from .._transport import ApiRequest, AsyncTransport, SyncTransport, query
from ..models import AuditEvent, Page

_PAGE = TypeAdapter(Page[AuditEvent])


def _list(cursor: str | None, limit: int | None) -> ApiRequest:
    return ApiRequest("GET", "/api/v1/audit-events", query(cursor=cursor, limit=limit))


class AuditEvents:
    """The audit log of the workspace: who did what, newest first.

    Requires an API key with the ``audit`` grant. In the cloud only the events
    within the audit history of the workspace owner's plan are listed.
    """

    def __init__(self, transport: SyncTransport) -> None:
        """Binds the resource to the client transport."""
        self._transport = transport

    def list(self, *, cursor: str | None = None, limit: int | None = None) -> Page[AuditEvent]:
        """Lists one page of events, newest first.

        Args:
            cursor: The ``next_cursor`` of the previous page; omit it for the first page.
            limit: Items per page, from 1 to 100 (the API defaults to 20).
        """
        return self._transport.send(_list(cursor, limit), _PAGE)

    def list_all(self, *, limit: int | None = None) -> Iterator[AuditEvent]:
        """Iterates over every event, newest first, requesting the next page when the previous one is used up.

        Args:
            limit: Items per request, from 1 to 100 (the API defaults to 20).
        """
        cursor: str | None = None
        while True:
            page = self.list(cursor=cursor, limit=limit)
            yield from page.items
            if page.next_cursor is None:
                return
            cursor = page.next_cursor


class AsyncAuditEvents:
    """The audit log of the workspace, for :class:`~templr.AsyncTemplr`; see :class:`AuditEvents`."""

    def __init__(self, transport: AsyncTransport) -> None:
        """Binds the resource to the client transport."""
        self._transport = transport

    async def list(self, *, cursor: str | None = None, limit: int | None = None) -> Page[AuditEvent]:
        """Lists one page of events; see :meth:`AuditEvents.list`."""
        return await self._transport.send(_list(cursor, limit), _PAGE)

    async def list_all(self, *, limit: int | None = None) -> AsyncIterator[AuditEvent]:
        """Iterates over every event; see :meth:`AuditEvents.list_all`."""
        cursor: str | None = None
        while True:
            page = await self.list(cursor=cursor, limit=limit)
            for event in page.items:
                yield event
            if page.next_cursor is None:
                return
            cursor = page.next_cursor
