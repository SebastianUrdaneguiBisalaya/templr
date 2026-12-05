"""Official Python SDK for the Templr REST API.

Example:
    >>> from templr import Templr
    >>> client = Templr(api_key="tmpl_...", base_url="https://templr.example.com")
    >>> email = client.templates.render("8f0c...", values={"name": "Ada"})
    >>> email.html
"""

from importlib.metadata import version

from ._client import AsyncTemplr, Templr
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
    TemplrError,
    UnexpectedResponseError,
    UnprocessableEntityError,
    UploadError,
)
from .models import (
    Asset,
    AssetFolder,
    AssetUpload,
    AuditActor,
    AuditEvent,
    Deleted,
    ImageContentType,
    Page,
    Payment,
    PresignedUpload,
    RenderedTemplate,
    SavedTemplate,
    SortOrder,
    Template,
    TemplateDocument,
    TemplateMark,
    TemplateNode,
    TemplateSummary,
    TemplateVariable,
    TemplateVersion,
    TemplateVersionSummary,
)

__version__ = version("templr")

__all__ = [
    "APIConnectionError",
    "APIError",
    "APITimeoutError",
    "Asset",
    "AssetFolder",
    "AssetUpload",
    "AsyncTemplr",
    "AuditActor",
    "AuditEvent",
    "AuthenticationError",
    "BadRequestError",
    "ConflictError",
    "Deleted",
    "ImageContentType",
    "InternalServerError",
    "NotFoundError",
    "Page",
    "PayloadTooLargeError",
    "Payment",
    "PermissionDeniedError",
    "PresignedUpload",
    "RateLimitError",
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
    "Templr",
    "TemplrError",
    "UnexpectedResponseError",
    "UnprocessableEntityError",
    "UploadError",
    "__version__",
]
