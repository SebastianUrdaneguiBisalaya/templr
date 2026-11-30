"""The ``templates`` resource: list, get and render templates."""

from __future__ import annotations

from collections.abc import Mapping
from uuid import UUID

from pydantic import JsonValue, TypeAdapter

from .._transport import ApiRequest, AsyncTransport, SyncTransport, path_id, query
from ..models import Page, RenderedTemplate, Template, TemplateSummary, TemplateVersion, TemplateVersionSummary

_VERSION_PAGE = TypeAdapter(Page[TemplateVersionSummary])
_DRAFT_PAGE = TypeAdapter(Page[TemplateSummary])
_VERSION = TypeAdapter(TemplateVersion)
_DRAFT = TypeAdapter(Template)
_RENDERED = TypeAdapter(RenderedTemplate)


def _list(cursor: str | None, limit: int | None, *, draft: bool) -> ApiRequest:
    return ApiRequest("GET", "/api/v1/templates", query(cursor=cursor, limit=limit, draft="true" if draft else None))


def _get(template_id: str | UUID, *, draft: bool) -> ApiRequest:
    return ApiRequest("GET", f"/api/v1/templates/{path_id(template_id)}", query(draft="true" if draft else None))


def _render(template_id: str | UUID, values: Mapping[str, str] | None, *, draft: bool) -> ApiRequest:
    body: dict[str, JsonValue] = {}
    if values is not None:
        body["values"] = {key: value for key, value in values.items()}
    return ApiRequest(
        "POST",
        f"/api/v1/templates/{path_id(template_id)}/render",
        query(draft="true" if draft else None),
        body,
    )


class Templates:
    """Templates of the workspace. Requires a ``read`` or ``write`` API key."""

    def __init__(self, transport: SyncTransport) -> None:
        """Binds the resource to the client transport."""
        self._transport = transport

    def list(self, *, cursor: str | None = None, limit: int | None = None) -> Page[TemplateVersionSummary]:
        """Lists the published templates, each with its latest version, most recently published first.

        Args:
            cursor: The ``next_cursor`` of the previous page; omit it for the first page.
            limit: Items per page, from 1 to 100 (the API defaults to 20).
        """
        return self._transport.send(_list(cursor, limit, draft=False), _VERSION_PAGE)

    def list_drafts(self, *, cursor: str | None = None, limit: int | None = None) -> Page[TemplateSummary]:
        """Lists every template with its draft, most recently updated first.

        Args:
            cursor: The ``next_cursor`` of the previous page; omit it for the first page.
            limit: Items per page, from 1 to 100 (the API defaults to 20).
        """
        return self._transport.send(_list(cursor, limit, draft=True), _DRAFT_PAGE)

    def get(self, template_id: str | UUID) -> TemplateVersion:
        """Gets the latest published version of a template, with its document.

        Raises:
            NotFoundError: The template does not exist or was never published.
        """
        return self._transport.send(_get(template_id, draft=False), _VERSION)

    def get_draft(self, template_id: str | UUID) -> Template:
        """Gets the draft of a template, with its document.

        Raises:
            NotFoundError: The template does not exist.
        """
        return self._transport.send(_get(template_id, draft=True), _DRAFT)

    def render(
        self,
        template_id: str | UUID,
        *,
        values: Mapping[str, str] | None = None,
        draft: bool = False,
    ) -> RenderedTemplate:
        """Renders a template to email HTML and plain text.

        Args:
            template_id: The id of the template.
            values: Values for the placeholders, by key; missing keys use the placeholder's fallback.
            draft: Render the draft instead of the latest published version.

        Raises:
            NotFoundError: The template does not exist, or was never published and ``draft`` is false.
        """
        return self._transport.send(_render(template_id, values, draft=draft), _RENDERED)


class AsyncTemplates:
    """Templates of the workspace, for :class:`~templr.AsyncTemplr`. Requires a ``read`` or ``write`` API key."""

    def __init__(self, transport: AsyncTransport) -> None:
        """Binds the resource to the client transport."""
        self._transport = transport

    async def list(self, *, cursor: str | None = None, limit: int | None = None) -> Page[TemplateVersionSummary]:
        """Lists the published templates; see :meth:`Templates.list`."""
        return await self._transport.send(_list(cursor, limit, draft=False), _VERSION_PAGE)

    async def list_drafts(self, *, cursor: str | None = None, limit: int | None = None) -> Page[TemplateSummary]:
        """Lists every template with its draft; see :meth:`Templates.list_drafts`."""
        return await self._transport.send(_list(cursor, limit, draft=True), _DRAFT_PAGE)

    async def get(self, template_id: str | UUID) -> TemplateVersion:
        """Gets the latest published version of a template; see :meth:`Templates.get`."""
        return await self._transport.send(_get(template_id, draft=False), _VERSION)

    async def get_draft(self, template_id: str | UUID) -> Template:
        """Gets the draft of a template; see :meth:`Templates.get_draft`."""
        return await self._transport.send(_get(template_id, draft=True), _DRAFT)

    async def render(
        self,
        template_id: str | UUID,
        *,
        values: Mapping[str, str] | None = None,
        draft: bool = False,
    ) -> RenderedTemplate:
        """Renders a template to email HTML and plain text; see :meth:`Templates.render`."""
        return await self._transport.send(_render(template_id, values, draft=draft), _RENDERED)
