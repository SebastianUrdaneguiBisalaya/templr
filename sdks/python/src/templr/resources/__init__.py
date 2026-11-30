"""The resources of the Templr API, one module per resource."""

from .assets import Assets, AsyncAssets
from .templates import AsyncTemplates, Templates

__all__ = ["Assets", "AsyncAssets", "AsyncTemplates", "Templates"]
