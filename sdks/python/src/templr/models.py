"""Typed models of the Templr REST API v1 responses.

Fields use ``snake_case`` in Python and are read from the ``camelCase`` JSON of
the API. Unknown fields are ignored, so newer servers that add fields keep
working with this SDK. Models are immutable.
"""

from __future__ import annotations

from datetime import datetime
from typing import Generic, Literal, TypeVar

from pydantic import BaseModel, ConfigDict, JsonValue, model_validator
from pydantic.alias_generators import to_camel

ImageContentType = Literal["image/gif", "image/jpeg", "image/png", "image/webp"]

SortOrder = Literal["desc", "asc"]
"""The order of the template lists: newest first (``desc``, the default) or oldest first (``asc``)."""
"""The image types the API accepts for uploads."""

ItemT = TypeVar("ItemT", bound=BaseModel)


class TemplrModel(BaseModel):
    """Base class of every API model."""

    model_config = ConfigDict(
        alias_generator=to_camel,
        validate_by_alias=True,
        validate_by_name=True,
        frozen=True,
        extra="ignore",
    )


class Page(TemplrModel, Generic[ItemT]):
    """A page of a list.

    Attributes:
        items: The items of this page.
        next_cursor: Pass it as ``cursor`` to get the next page; ``None`` on the last page.
        total: How many items the whole list has.
    """

    items: list[ItemT]
    next_cursor: str | None
    total: int


class TemplateMark(TemplrModel):
    """A mark applied to text in a template document, e.g. bold or a link."""

    type: str
    attrs: dict[str, JsonValue] | None = None


class TemplateNode(TemplrModel):
    """A node of a template document, e.g. a paragraph, an image or a text run."""

    type: str
    attrs: dict[str, JsonValue] | None = None
    content: list[TemplateNode] | None = None
    marks: list[TemplateMark] | None = None
    text: str | None = None


class TemplateDocument(TemplrModel):
    """The editable document of a template."""

    type: Literal["doc"]
    content: list[TemplateNode]


class TemplateSummary(TemplrModel):
    """A template without its document (the draft editors work on)."""

    id: str
    workspace_id: str
    name: str
    created_at: datetime
    updated_at: datetime


class Template(TemplateSummary):
    """A template with its draft document.

    ``brand_kit_id`` is the brand kit the template renders with; ``None`` for the workspace default (or when the
    instance does not return it).
    """

    document: TemplateDocument
    brand_kit_id: str | None = None


class SavedTemplate(Template):
    """A template created or updated through the API, with the link that opens it in the editor.

    The editor shows the templates of the user's active workspace.
    """

    editor_url: str


class TemplateVersionSummary(TemplrModel):
    """A published version of a template, without its document."""

    id: str
    template_id: str
    workspace_id: str
    name: str
    version: int
    published_at: datetime


class TemplateVersion(TemplateVersionSummary):
    """A published version of a template, with its document."""

    document: TemplateDocument


class RenderedTemplate(TemplrModel):
    """A rendered email.

    Attributes:
        html: The email HTML.
        text: The plain text version of the email.
    """

    html: str
    text: str


class TemplateVariable(TemplrModel):
    """A variable of a template.

    Attributes:
        key: The key its value is sent with when rendering.
        fallback: What renders without a value; ``None`` for nothing.
    """

    key: str
    fallback: str | None


class Asset(TemplrModel):
    """An uploaded image with its public URL."""

    id: str
    workspace_id: str
    content_type: str
    name: str | None = None
    """The uploaded file's name; ``None`` when it was uploaded without one or the instance does not return it."""
    size_bytes: int
    url: str
    preview_url: str
    """A small WebP preview, at most 256 pixels on its longest side; the image ``url`` for images uploaded before
    previews existed, or when the instance does not return previews."""
    folder_id: str | None = None
    """The folder the image is in; ``None`` at the root."""
    description: str | None = None
    """What the image shows, used as its alt text; ``None`` until someone describes it."""
    width: int | None = None
    """The width in pixels, read from the image by the server; ``None`` when it is not known."""
    height: int | None = None
    """The height in pixels, read from the image by the server; ``None`` when it is not known."""
    created_at: datetime

    @model_validator(mode="before")
    @classmethod
    def _default_preview(cls, data: object) -> object:
        """Instances older than previews do not return ``previewUrl``: the image itself is its preview."""
        if isinstance(data, dict) and "previewUrl" not in data and "preview_url" not in data and "url" in data:
            return {**data, "previewUrl": data["url"]}
        return data


class AssetFolder(TemplrModel):
    """A folder of images.

    Attributes:
        id: The folder id.
        workspace_id: The workspace it belongs to.
        name: Its name, unique in the workspace whatever its case.
        asset_count: How many uploaded images it holds.
        created_at: When it was created.
        updated_at: When it was last renamed.
    """

    id: str
    workspace_id: str
    name: str
    asset_count: int
    created_at: datetime
    updated_at: datetime


class AuditActor(TemplrModel):
    """Who did an audited action.

    Attributes:
        id: The user id of a member (``user``) or the id of an API key (``api_key``).
        type: ``user`` or ``api_key``.
    """

    id: str
    type: Literal["user", "api_key"]


class AuditEvent(TemplrModel):
    """A recorded event of the workspace audit log.

    Attributes:
        id: The event id.
        action: What happened, e.g. ``template.published``.
        actor: Who did it.
        resource_type: What it happened to, e.g. ``template``.
        resource_id: The id of that resource.
        resource_exists: Whether the template or component still exists; always ``False`` for other resources.
        metadata: Non-secret details, which depend on the action.
        created_at: When it happened.
    """

    id: str
    action: str
    actor: AuditActor
    resource_type: str
    resource_id: str
    resource_exists: bool
    metadata: dict[str, str | bool | int | float | None]
    created_at: datetime


class Payment(TemplrModel):
    """A payment of the workspace owner's subscription. Never holds card numbers or tokens.

    Attributes:
        id: The payment id.
        status: The status, as Mercado Pago reports it, e.g. ``approved``, ``rejected`` or ``refunded``.
        amount: The charged amount, in ``currency``.
        amount_refunded: How much of the amount was refunded; ``0`` when nothing was.
        currency: The ISO 4217 code of the currency, e.g. ``USD``.
        payment_method_id: The card brand, e.g. ``visa``, when known.
        card_last_four_digits: The last four digits of the card, when known.
        paid_at: When the payment was approved; ``None`` while it is not.
        created_at: When the payment was created.
        receipt_url: The page of the app that opens the receipt, where the workspace owner can print it
            as PDF; ``None`` when the payment has no receipt (only approved payments get one).
    """

    id: str
    status: str
    amount: float
    amount_refunded: float
    currency: str
    payment_method_id: str | None
    card_last_four_digits: str | None
    paid_at: datetime | None
    created_at: datetime
    receipt_url: str | None


class PresignedUpload(TemplrModel):
    """Where and how to upload the file of a pending image upload.

    Send every entry of ``fields``, then the file as the last field, as
    ``multipart/form-data`` to ``url``.
    """

    url: str
    fields: dict[str, str]


class AssetUpload(TemplrModel):
    """A pending image upload.

    Attributes:
        asset_id: The id of the image; confirm the upload with it.
        expires_at: Upload the file before this moment.
        upload: Where and how to upload the file.
        url: The public URL the image will have once confirmed.
    """

    asset_id: str
    expires_at: datetime
    upload: PresignedUpload
    url: str


class Deleted(TemplrModel):
    """The id of a deleted resource."""

    id: str


__all__ = [
    "Asset",
    "AssetUpload",
    "Deleted",
    "ImageContentType",
    "Page",
    "PresignedUpload",
    "RenderedTemplate",
    "SavedTemplate",
    "SortOrder",
    "Template",
    "TemplateDocument",
    "TemplateMark",
    "TemplateNode",
    "TemplateSummary",
    "TemplateVariable",
    "TemplateVersion",
    "TemplateVersionSummary",
    "TemplrModel",
]
