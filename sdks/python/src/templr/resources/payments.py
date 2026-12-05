"""The ``payments`` resource: read the payments of the workspace owner's subscription."""

from __future__ import annotations

from collections.abc import AsyncIterator, Iterator

from pydantic import TypeAdapter

from .._transport import ApiRequest, AsyncTransport, SyncTransport, query
from ..models import Page, Payment

_PAGE = TypeAdapter(Page[Payment])


def _list(cursor: str | None, limit: int | None) -> ApiRequest:
    return ApiRequest("GET", "/api/v1/payments", query(cursor=cursor, limit=limit))


class Payments:
    """The payments of the workspace owner's subscription, newest first, each with the link to its receipt.

    Requires an API key with the ``billing`` grant, which only the workspace
    owner can give.
    """

    def __init__(self, transport: SyncTransport) -> None:
        """Binds the resource to the client transport."""
        self._transport = transport

    def list(self, *, cursor: str | None = None, limit: int | None = None) -> Page[Payment]:
        """Lists one page of payments, newest first.

        Args:
            cursor: The ``next_cursor`` of the previous page; omit it for the first page.
            limit: Items per page, from 1 to 100 (the API defaults to 20).
        """
        return self._transport.send(_list(cursor, limit), _PAGE)

    def list_all(self, *, limit: int | None = None) -> Iterator[Payment]:
        """Iterates over every payment, newest first, requesting the next page when the previous one is used up.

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


class AsyncPayments:
    """The payments of the workspace owner's subscription, for :class:`~templr.AsyncTemplr`; see :class:`Payments`."""

    def __init__(self, transport: AsyncTransport) -> None:
        """Binds the resource to the client transport."""
        self._transport = transport

    async def list(self, *, cursor: str | None = None, limit: int | None = None) -> Page[Payment]:
        """Lists one page of payments; see :meth:`Payments.list`."""
        return await self._transport.send(_list(cursor, limit), _PAGE)

    async def list_all(self, *, limit: int | None = None) -> AsyncIterator[Payment]:
        """Iterates over every payment; see :meth:`Payments.list_all`."""
        cursor: str | None = None
        while True:
            page = await self.list(cursor=cursor, limit=limit)
            for payment in page.items:
                yield payment
            if page.next_cursor is None:
                return
            cursor = page.next_cursor
