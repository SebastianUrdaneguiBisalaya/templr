"""Sample API responses, in the JSON shape the API sends; validated against the OpenAPI document."""

from pydantic import JsonValue

TEMPLATE_ID = "2b0f3a0e-6a1c-4d43-9a57-1f1f6b7d5e01"
VERSION_ID = "6d7c8b9a-0e1f-4a2b-8c3d-4e5f6a7b8c9d"
WORKSPACE_ID = "9a8b7c6d-5e4f-4a3b-9c2d-1e0f9a8b7c6d"
ASSET_ID = "0c1d2e3f-4a5b-4c6d-8e7f-8a9b0c1d2e3f"

DOCUMENT: JsonValue = {
    "type": "doc",
    "content": [
        {
            "type": "paragraph",
            "attrs": {"align": "left", "spacing": None},
            "content": [
                {"type": "text", "text": "Hello "},
                {"type": "placeholder", "attrs": {"key": "name", "fallback": "there"}},
                {"type": "text", "text": "!", "marks": [{"type": "bold"}]},
            ],
        }
    ],
}

TEMPLATE_SUMMARY: dict[str, JsonValue] = {
    "id": TEMPLATE_ID,
    "workspaceId": WORKSPACE_ID,
    "name": "Welcome",
    "createdAt": "2026-11-01T10:00:00.000Z",
    "updatedAt": "2026-11-02T12:30:00.000Z",
}

TEMPLATE: dict[str, JsonValue] = {**TEMPLATE_SUMMARY, "document": DOCUMENT, "brandKitId": None}

# A document as clients write it: it matches the document model.
WRITTEN_DOCUMENT: JsonValue = {
    "type": "doc",
    "content": [
        {
            "type": "paragraph",
            "content": [
                {"type": "text", "text": "Hello "},
                {"type": "variable", "attrs": {"key": "name", "fallback": "there"}},
                {"type": "text", "text": "!", "marks": [{"type": "bold"}]},
            ],
        }
    ],
}

SAVED_TEMPLATE: JsonValue = {
    **TEMPLATE,
    "document": WRITTEN_DOCUMENT,
    "editorUrl": f"https://templr.example.com/templates/{TEMPLATE_ID}",
}

TEMPLATE_VERSION_SUMMARY: dict[str, JsonValue] = {
    "id": VERSION_ID,
    "templateId": TEMPLATE_ID,
    "workspaceId": WORKSPACE_ID,
    "name": "Welcome",
    "version": 3,
    "publishedAt": "2026-11-03T08:15:00.000Z",
}

TEMPLATE_VERSION: JsonValue = {**TEMPLATE_VERSION_SUMMARY, "document": DOCUMENT}

TEMPLATE_VERSION_SUMMARY_PAGE: JsonValue = {"items": [TEMPLATE_VERSION_SUMMARY], "nextCursor": "cursor-2", "total": 21}

TEMPLATE_SUMMARY_PAGE: JsonValue = {"items": [TEMPLATE_SUMMARY], "nextCursor": None, "total": 1}

RENDERED_TEMPLATE: JsonValue = {"html": "<!DOCTYPE html><html><body>Hello Ada!</body></html>", "text": "Hello Ada!"}

TEMPLATE_VARIABLE: JsonValue = {"key": "name", "fallback": "there"}

TEMPLATE_VARIABLE_LIST: JsonValue = {"items": [TEMPLATE_VARIABLE, {"key": "plan", "fallback": None}]}

ASSET: JsonValue = {
    "id": ASSET_ID,
    "workspaceId": WORKSPACE_ID,
    "contentType": "image/png",
    "name": "logo.png",
    "sizeBytes": 2048,
    "url": "https://cdn.example.com/assets/logo.png",
    "previewUrl": "https://cdn.example.com/assets/logo.preview.webp",
    "createdAt": "2026-11-04T09:00:00.000Z",
    "folderId": None,
    "description": None,
    "width": 128,
    "height": 64,
}

ASSET_PAGE: JsonValue = {"items": [ASSET], "nextCursor": None, "total": 1}

ASSET_FOLDER_ID = "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d"

ASSET_FOLDER: JsonValue = {
    "id": ASSET_FOLDER_ID,
    "workspaceId": WORKSPACE_ID,
    "name": "Summer sale",
    "assetCount": 3,
    "createdAt": "2026-11-04T09:00:00.000Z",
    "updatedAt": "2026-11-04T09:00:00.000Z",
}

ASSET_FOLDER_LIST: JsonValue = {"items": [ASSET_FOLDER]}

ASSET_UPLOAD: JsonValue = {
    "assetId": ASSET_ID,
    "expiresAt": "2026-11-04T09:10:00.000Z",
    "upload": {"url": "https://bucket.example.com/", "fields": {"key": "assets/logo.png", "policy": "abc"}},
    "url": "https://cdn.example.com/assets/logo.png",
}

DELETED: JsonValue = {"id": ASSET_ID}

AUDIT_EVENT: JsonValue = {
    "id": "8f7e6d5c-4b3a-4291-8f7e-6d5c4b3a2918",
    "action": "template.updated",
    "actor": {"id": "user-1", "type": "user"},
    "resourceType": "template",
    "resourceId": TEMPLATE_ID,
    "resourceExists": True,
    "metadata": {"documentChanged": True, "name": "Welcome"},
    "createdAt": "2026-12-01T10:00:00.000Z",
}

AUDIT_EVENT_PAGE: JsonValue = {"items": [AUDIT_EVENT], "nextCursor": None, "total": 1}

PAYMENT: JsonValue = {
    "id": "3c2b1a09-8f7e-4d6c-9b5a-4f3e2d1c0b9a",
    "status": "approved",
    "amount": 19.9,
    "amountRefunded": 0,
    "currency": "USD",
    "paymentMethodId": "visa",
    "cardLastFourDigits": "4242",
    "paidAt": "2026-12-01T10:00:05.000Z",
    "createdAt": "2026-12-01T10:00:00.000Z",
    "receiptUrl": "https://app.example.com/subscription?receipt=3c2b1a09-8f7e-4d6c-9b5a-4f3e2d1c0b9a",
}

PAYMENT_PAGE: JsonValue = {"items": [PAYMENT], "nextCursor": None, "total": 1}


def error_body(code: str, message: str, issues: list[str] | None = None) -> JsonValue:
    """An error response body."""
    return {"error": {"code": code, "message": message, "issues": list(issues or [])}}


SAMPLES: dict[str, JsonValue] = {
    "Asset": ASSET,
    "AssetFolder": ASSET_FOLDER,
    "AssetFolderList": ASSET_FOLDER_LIST,
    "AssetPage": ASSET_PAGE,
    "AssetUpload": ASSET_UPLOAD,
    "AuditEvent": AUDIT_EVENT,
    "AuditEventPage": AUDIT_EVENT_PAGE,
    "Payment": PAYMENT,
    "PaymentPage": PAYMENT_PAGE,
    "Deleted": DELETED,
    "Error": error_body("validation_error", "Invalid body.", ["values.name: expected string"]),
    "RenderedTemplate": RENDERED_TEMPLATE,
    "SavedTemplate": SAVED_TEMPLATE,
    "Template": TEMPLATE,
    "TemplateDocumentModel": WRITTEN_DOCUMENT,
    "TemplateDocument": DOCUMENT,
    "TemplateSummary": TEMPLATE_SUMMARY,
    "TemplateSummaryPage": TEMPLATE_SUMMARY_PAGE,
    "TemplateVariable": TEMPLATE_VARIABLE,
    "TemplateVariableList": TEMPLATE_VARIABLE_LIST,
    "TemplateVersion": TEMPLATE_VERSION,
    "TemplateVersionSummary": TEMPLATE_VERSION_SUMMARY,
    "TemplateVersionSummaryPage": TEMPLATE_VERSION_SUMMARY_PAGE,
}
"""One sample per component schema of the OpenAPI document, by component name."""
