"""The ``templates`` resource: create, update, list, get and render templates, and manage their variables."""

from __future__ import annotations

import builtins
from collections.abc import Mapping
from enum import Enum
from typing import Final, Literal
from uuid import UUID

from pydantic import JsonValue, TypeAdapter

from .._transport import ApiRequest, AsyncTransport, SyncTransport, path_id, query
from ..models import (
    Page,
    RenderedTemplate,
    SavedTemplate,
    SortOrder,
    Template,
    TemplateSummary,
    TemplateVariable,
    TemplateVersion,
    TemplateVersionSummary,
    TemplrModel,
)


class _Unset(Enum):
    """Marks an argument that was not given, where ``None`` is a value of its own."""

    UNSET = "UNSET"


_UNSET: Final = _Unset.UNSET


class _TemplateVariableList(TemplrModel):
    items: list[TemplateVariable]


_VERSION_PAGE = TypeAdapter(Page[TemplateVersionSummary])
_DRAFT_PAGE = TypeAdapter(Page[TemplateSummary])
_VERSION = TypeAdapter(TemplateVersion)
_DRAFT = TypeAdapter(Template)
_RENDERED = TypeAdapter(RenderedTemplate)
_VARIABLES = TypeAdapter(_TemplateVariableList)
_VARIABLE = TypeAdapter(TemplateVariable)
_SAVED = TypeAdapter(SavedTemplate)


def _brand_kit(brand_kit_id: str | UUID | None) -> str | None:
    return None if brand_kit_id is None else str(brand_kit_id)


def _create(name: str, document: JsonValue, brand_kit_id: str | UUID | Literal[_Unset.UNSET] | None) -> ApiRequest:
    body: dict[str, JsonValue] = {"document": document, "name": name}
    if brand_kit_id is not _UNSET:
        body["brandKitId"] = _brand_kit(brand_kit_id)
    return ApiRequest("POST", "/api/v1/templates", json=body)


def _update(
    template_id: str | UUID,
    name: str | None,
    document: JsonValue,
    brand_kit_id: str | UUID | Literal[_Unset.UNSET] | None,
) -> ApiRequest:
    body: dict[str, JsonValue] = {}
    if name is not None:
        body["name"] = name
    if document is not None:
        body["document"] = document
    if brand_kit_id is not _UNSET:
        body["brandKitId"] = _brand_kit(brand_kit_id)
    return ApiRequest("PATCH", f"/api/v1/templates/{path_id(template_id)}", json=body)


def _list(cursor: str | None, limit: int | None, order: SortOrder | None, *, draft: bool) -> ApiRequest:
    return ApiRequest(
        "GET", "/api/v1/templates", query(cursor=cursor, limit=limit, order=order, draft="true" if draft else None)
    )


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


def _list_variables(template_id: str | UUID, *, draft: bool) -> ApiRequest:
    return ApiRequest(
        "GET", f"/api/v1/templates/{path_id(template_id)}/variables", query(draft="true" if draft else None)
    )


def _update_variable(
    template_id: str | UUID, key: str, new_key: str | None, fallback: str | Literal[_Unset.UNSET] | None
) -> ApiRequest:
    body: dict[str, JsonValue] = {}
    if new_key is not None:
        body["key"] = new_key
    if fallback is not _UNSET:
        body["fallback"] = fallback
    return ApiRequest("PATCH", f"/api/v1/templates/{path_id(template_id)}/variables/{path_id(key)}", json=body)


class Templates:
    """Templates of the workspace.

    Reads require a ``read`` or ``write`` API key; :meth:`create`, :meth:`update` and :meth:`update_variable`
    require a ``write`` key.
    """

    def __init__(self, transport: SyncTransport) -> None:
        """Binds the resource to the client transport."""
        self._transport = transport

    def create(
        self,
        *,
        name: str,
        document: JsonValue,
        brand_kit_id: str | UUID | Literal[_Unset.UNSET] | None = _UNSET,
    ) -> SavedTemplate:
        """Creates a template as a draft: nothing is published until someone publishes it in the editor.

        Requires a ``write`` API key.

        Args:
            name: The name, from 1 to 200 characters.
            document: TipTap JSON with a ``doc`` root that matches the ``TemplateDocumentModel`` schema of the
                OpenAPI document.
            brand_kit_id: The brand kit the template renders with, from the same workspace; omit it or pass
                ``None`` for the workspace default.

        Returns:
            The template, with ``editor_url``: the link that opens it in the editor.

        Raises:
            BadRequestError: The name is invalid or the brand kit is not in the workspace.
            UnprocessableEntityError: The document does not match the document model; ``issues`` lists every
                problem.
            APIError: Status 402 (``quota_exceeded``) on Templr Cloud when the plan allows no more templates.
        """
        return self._transport.send(_create(name, document, brand_kit_id), _SAVED)

    def update(
        self,
        template_id: str | UUID,
        *,
        name: str | None = None,
        document: JsonValue = None,
        brand_kit_id: str | UUID | Literal[_Unset.UNSET] | None = _UNSET,
    ) -> SavedTemplate:
        """Changes the name, the document, the brand kit or several of them in the draft of a template.

        Works like an autosave of the editor: published versions are not changed. Requires a ``write`` API key.

        Args:
            template_id: The id of the template.
            name: The new name. Omit it to keep the current one.
            document: The new document, like in :meth:`create`. Omit it to keep the current one.
            brand_kit_id: The brand kit, from the same workspace; ``None`` for the workspace default. Omit it to
                keep the current one.

        Returns:
            The template, with ``editor_url``.

        Raises:
            BadRequestError: No field was given, the name is invalid or the brand kit is not in the workspace.
            NotFoundError: The template does not exist.
            UnprocessableEntityError: The document does not match the document model.
        """
        return self._transport.send(_update(template_id, name, document, brand_kit_id), _SAVED)

    def list(
        self, *, cursor: str | None = None, limit: int | None = None, order: SortOrder | None = None
    ) -> Page[TemplateVersionSummary]:
        """Lists the published templates, each with its latest version, most recently published first.

        Args:
            cursor: The ``next_cursor`` of the previous page; omit it for the first page.
            limit: Items per page, from 1 to 100 (the API defaults to 20).
            order: ``"asc"`` lists the oldest first (the API defaults to ``"desc"``); keep the same order
                when passing ``cursor``.
        """
        return self._transport.send(_list(cursor, limit, order, draft=False), _VERSION_PAGE)

    def list_drafts(
        self, *, cursor: str | None = None, limit: int | None = None, order: SortOrder | None = None
    ) -> Page[TemplateSummary]:
        """Lists every template with its draft, most recently updated first.

        Args:
            cursor: The ``next_cursor`` of the previous page; omit it for the first page.
            limit: Items per page, from 1 to 100 (the API defaults to 20).
            order: ``"asc"`` lists the oldest first (the API defaults to ``"desc"``); keep the same order
                when passing ``cursor``.
        """
        return self._transport.send(_list(cursor, limit, order, draft=True), _DRAFT_PAGE)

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

    def list_variables(self, template_id: str | UUID, *, draft: bool = False) -> builtins.list[TemplateVariable]:
        """Lists the variables of a template: the values :meth:`render` takes.

        Each key appears once, in document order; the list is not paginated.

        Args:
            template_id: The id of the template.
            draft: List the variables of the draft instead of the latest published version.

        Raises:
            NotFoundError: The template does not exist, or was never published and ``draft`` is false.
        """
        return self._transport.send(_list_variables(template_id, draft=draft), _VARIABLES).items

    def update_variable(
        self,
        template_id: str | UUID,
        key: str,
        *,
        new_key: str | None = None,
        fallback: str | Literal[_Unset.UNSET] | None = _UNSET,
    ) -> TemplateVariable:
        """Renames a variable of the draft, changes its fallback or both, at every occurrence.

        Published versions are not changed. Requires a ``write`` API key.

        Args:
            template_id: The id of the template.
            key: The current key of the variable.
            new_key: The new key: letters, digits and ``_``, starting with a letter or ``_``.
            fallback: What renders without a value; ``None`` for nothing. Omit it to keep the current one.

        Returns:
            The variable as it is now.

        Raises:
            BadRequestError: Neither ``new_key`` nor ``fallback`` was given, or the new key is invalid.
            NotFoundError: The template or the variable does not exist.
            ConflictError: Another variable already has the new key (``conflict``).
        """
        return self._transport.send(_update_variable(template_id, key, new_key, fallback), _VARIABLE)


class AsyncTemplates:
    """Templates of the workspace, for :class:`~templr.AsyncTemplr`; see :class:`Templates`."""

    def __init__(self, transport: AsyncTransport) -> None:
        """Binds the resource to the client transport."""
        self._transport = transport

    async def create(
        self,
        *,
        name: str,
        document: JsonValue,
        brand_kit_id: str | UUID | Literal[_Unset.UNSET] | None = _UNSET,
    ) -> SavedTemplate:
        """Creates a template as a draft; see :meth:`Templates.create`."""
        return await self._transport.send(_create(name, document, brand_kit_id), _SAVED)

    async def update(
        self,
        template_id: str | UUID,
        *,
        name: str | None = None,
        document: JsonValue = None,
        brand_kit_id: str | UUID | Literal[_Unset.UNSET] | None = _UNSET,
    ) -> SavedTemplate:
        """Changes the draft of a template; see :meth:`Templates.update`."""
        return await self._transport.send(_update(template_id, name, document, brand_kit_id), _SAVED)

    async def list(
        self, *, cursor: str | None = None, limit: int | None = None, order: SortOrder | None = None
    ) -> Page[TemplateVersionSummary]:
        """Lists the published templates; see :meth:`Templates.list`."""
        return await self._transport.send(_list(cursor, limit, order, draft=False), _VERSION_PAGE)

    async def list_drafts(
        self, *, cursor: str | None = None, limit: int | None = None, order: SortOrder | None = None
    ) -> Page[TemplateSummary]:
        """Lists every template with its draft; see :meth:`Templates.list_drafts`."""
        return await self._transport.send(_list(cursor, limit, order, draft=True), _DRAFT_PAGE)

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

    async def list_variables(self, template_id: str | UUID, *, draft: bool = False) -> builtins.list[TemplateVariable]:
        """Lists the variables of a template; see :meth:`Templates.list_variables`."""
        return (await self._transport.send(_list_variables(template_id, draft=draft), _VARIABLES)).items

    async def update_variable(
        self,
        template_id: str | UUID,
        key: str,
        *,
        new_key: str | None = None,
        fallback: str | Literal[_Unset.UNSET] | None = _UNSET,
    ) -> TemplateVariable:
        """Renames a variable of the draft or changes its fallback; see :meth:`Templates.update_variable`."""
        return await self._transport.send(_update_variable(template_id, key, new_key, fallback), _VARIABLE)
