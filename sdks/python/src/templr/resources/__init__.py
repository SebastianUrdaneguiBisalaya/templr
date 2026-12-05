"""The resources of the Templr API, one module per resource."""

from .assets import Assets, AsyncAssets
from .audit_events import AsyncAuditEvents, AuditEvents
from .payments import AsyncPayments, Payments
from .templates import AsyncTemplates, Templates

__all__ = [
    "Assets",
    "AsyncAssets",
    "AsyncAuditEvents",
    "AsyncPayments",
    "AsyncTemplates",
    "AuditEvents",
    "Payments",
    "Templates",
]
