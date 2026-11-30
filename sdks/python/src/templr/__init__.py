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
)
from .models import (
    Asset,
    AssetUpload,
    Deleted,
    ImageContentType,
    Page,
    PresignedUpload,
    RenderedTemplate,
    Template,
    TemplateDocument,
    TemplateMark,
    TemplateNode,
    TemplateSummary,
    TemplateVersion,
    TemplateVersionSummary,
)

__version__ = version("templr")

__all__ = [
    "APIConnectionError",
    "APIError",
    "APITimeoutError",
    "Asset",
    "AssetUpload",
    "AsyncTemplr",
    "AuthenticationError",
    "BadRequestError",
    "ConflictError",
    "Deleted",
    "ImageContentType",
    "InternalServerError",
    "NotFoundError",
    "Page",
    "PayloadTooLargeError",
    "PermissionDeniedError",
    "PresignedUpload",
    "RateLimitError",
    "RenderedTemplate",
    "Template",
    "TemplateDocument",
    "TemplateMark",
    "TemplateNode",
    "TemplateSummary",
    "TemplateVersion",
    "TemplateVersionSummary",
    "Templr",
    "TemplrError",
    "UnexpectedResponseError",
    "__version__",
]
