"""Checks the SDK against the OpenAPI document of the REST API v1.

For every operation of the document, the SDK must send the documented method,
path, query parameters and body, and must parse the documented response.
"""

from __future__ import annotations

import re
from collections.abc import Callable
from dataclasses import dataclass
from typing import cast

import httpx
import pytest
import respx
from jsonschema import Draft202012Validator
from pydantic import JsonValue
from referencing import Registry
from referencing.jsonschema import DRAFT202012

from templr import Templr

from . import payloads
from .conftest import API_KEY, BASE_URL

SPEC_URI = "urn:templr:openapi"


@dataclass(frozen=True)
class Operation:
    """How the SDK calls one operation of the document, and a sample success response."""

    operation_id: str
    call: Callable[[Templr], object]
    response: JsonValue
    status: int = 200


OPERATIONS = [
    Operation(
        "createTemplate",
        lambda c: c.templates.create(name="Welcome", document=payloads.WRITTEN_DOCUMENT),
        payloads.SAVED_TEMPLATE,
        status=201,
    ),
    Operation(
        "createTemplate",
        lambda c: c.templates.create(name="Welcome", document=payloads.WRITTEN_DOCUMENT, brand_kit_id=None),
        payloads.SAVED_TEMPLATE,
        status=201,
    ),
    Operation(
        "updateTemplate",
        lambda c: c.templates.update(payloads.TEMPLATE_ID, name="Welcome", document=payloads.WRITTEN_DOCUMENT),
        payloads.SAVED_TEMPLATE,
    ),
    Operation(
        "updateTemplate", lambda c: c.templates.update(payloads.TEMPLATE_ID, brand_kit_id=None), payloads.SAVED_TEMPLATE
    ),
    Operation(
        "listTemplates", lambda c: c.templates.list(cursor="abc", limit=5), payloads.TEMPLATE_VERSION_SUMMARY_PAGE
    ),
    Operation("listTemplates", lambda c: c.templates.list_drafts(limit=5), payloads.TEMPLATE_SUMMARY_PAGE),
    Operation("getTemplate", lambda c: c.templates.get(payloads.TEMPLATE_ID), payloads.TEMPLATE_VERSION),
    Operation("getTemplate", lambda c: c.templates.get_draft(payloads.TEMPLATE_ID), payloads.TEMPLATE),
    Operation(
        "renderTemplate",
        lambda c: c.templates.render(payloads.TEMPLATE_ID, values={"name": "Ada"}),
        payloads.RENDERED_TEMPLATE,
    ),
    Operation(
        "renderTemplate",
        lambda c: c.templates.render(payloads.TEMPLATE_ID, draft=True),
        payloads.RENDERED_TEMPLATE,
    ),
    Operation(
        "listTemplateVariables",
        lambda c: c.templates.list_variables(payloads.TEMPLATE_ID),
        payloads.TEMPLATE_VARIABLE_LIST,
    ),
    Operation(
        "listTemplateVariables",
        lambda c: c.templates.list_variables(payloads.TEMPLATE_ID, draft=True),
        payloads.TEMPLATE_VARIABLE_LIST,
    ),
    Operation(
        "updateTemplateVariable",
        lambda c: c.templates.update_variable(payloads.TEMPLATE_ID, "name", new_key="first_name", fallback=None),
        payloads.TEMPLATE_VARIABLE,
    ),
    Operation(
        "updateTemplateVariable",
        lambda c: c.templates.update_variable(payloads.TEMPLATE_ID, "name", fallback="friend"),
        payloads.TEMPLATE_VARIABLE,
    ),
    Operation("listAssets", lambda c: c.assets.list(cursor="abc", limit=10), payloads.ASSET_PAGE),
    Operation(
        "listAssets", lambda c: c.assets.list(folder=payloads.ASSET_FOLDER_ID, search="logo"), payloads.ASSET_PAGE
    ),
    Operation("listAssets", lambda c: c.assets.list(folder="root"), payloads.ASSET_PAGE),
    Operation(
        "importAsset",
        lambda c: c.assets.import_from_url(
            "https://images.example.com/logo.png",
            name="logo.png",
            folder_id=payloads.ASSET_FOLDER_ID,
            description="Company logo",
        ),
        payloads.ASSET,
        status=201,
    ),
    Operation(
        "updateAsset",
        lambda c: c.assets.update(payloads.ASSET_ID, description="Company logo", folder_id=payloads.ASSET_FOLDER_ID),
        payloads.ASSET,
    ),
    Operation(
        "updateAsset", lambda c: c.assets.update(payloads.ASSET_ID, description=None, folder_id=None), payloads.ASSET
    ),
    Operation("listAssetFolders", lambda c: c.asset_folders.list(), payloads.ASSET_FOLDER_LIST),
    Operation(
        "createAssetUpload",
        lambda c: c.assets.create_upload(content_type="image/png", size_bytes=2048),
        payloads.ASSET_UPLOAD,
        status=201,
    ),
    Operation("confirmAssetUpload", lambda c: c.assets.confirm(payloads.ASSET_ID), payloads.ASSET),
    Operation("deleteAsset", lambda c: c.assets.delete(payloads.ASSET_ID), payloads.DELETED),
    Operation("listAuditEvents", lambda c: c.audit_events.list(cursor="abc", limit=10), payloads.AUDIT_EVENT_PAGE),
    Operation("listPayments", lambda c: c.payments.list(cursor="abc", limit=10), payloads.PAYMENT_PAGE),
    Operation("getOpenApiDocument", lambda c: c.get_openapi_document(), {"openapi": "3.1.0"}),
]


def _escape(token: str) -> str:
    return token.replace("~", "~0").replace("/", "~1")


def _validate(spec: dict[str, JsonValue], pointer: str, instance: object) -> None:
    """Validates an instance against the schema at a JSON pointer of the document."""
    registry: Registry[object] = Registry().with_resource(SPEC_URI, DRAFT202012.create_resource(spec))
    validator = Draft202012Validator(
        {"$ref": f"{SPEC_URI}#{pointer}"},
        registry=registry,
        format_checker=Draft202012Validator.FORMAT_CHECKER,
    )
    validator.validate(instance)


def _object(value: JsonValue) -> dict[str, JsonValue]:
    assert isinstance(value, dict)
    return value


def _operations(spec: dict[str, JsonValue]) -> dict[str, tuple[str, str, dict[str, JsonValue]]]:
    """Every operation of the document by id: (method, path, operation)."""
    found: dict[str, tuple[str, str, dict[str, JsonValue]]] = {}
    for path, item in _object(spec["paths"]).items():
        for method, operation in _object(item).items():
            found[cast("str", _object(operation)["operationId"])] = (method, path, _object(operation))
    return found


def test_every_documented_operation_is_covered(spec: dict[str, JsonValue]) -> None:
    assert set(_operations(spec)) == {operation.operation_id for operation in OPERATIONS}


@pytest.mark.parametrize("component", sorted(payloads.SAMPLES))
def test_samples_match_the_document(spec: dict[str, JsonValue], component: str) -> None:
    _validate(spec, f"/components/schemas/{component}", payloads.SAMPLES[component])


@pytest.mark.parametrize("operation", OPERATIONS, ids=lambda operation: operation.operation_id)
def test_requests_and_responses_match_the_document(spec: dict[str, JsonValue], operation: Operation) -> None:
    method, path, documented = _operations(spec)[operation.operation_id]

    with respx.mock(base_url=BASE_URL) as router:
        route = router.route().mock(return_value=httpx.Response(operation.status, json=operation.response))
        with Templr(api_key=API_KEY, base_url=BASE_URL) as client:
            operation.call(client)
    request = route.calls.last.request

    # Method and path
    assert request.method == method.upper()
    pattern = re.sub(r"\\\{[^}]+\\\}", "[^/]+", re.escape(path))
    assert re.fullmatch(pattern, request.url.path), f"{request.url.path} does not match {path}"

    # Query parameters
    parameters = [_object(parameter) for parameter in cast("list[JsonValue]", documented.get("parameters", []))]
    documented_query = {parameter["name"] for parameter in parameters if parameter["in"] == "query"}
    assert set(request.url.params.keys()) <= documented_query

    # Body
    body_pointer = f"/paths/{_escape(path)}/{method}/requestBody/content/application~1json/schema"
    if request.content:
        assert "requestBody" in documented, "the SDK sends a body the document does not describe"
        _validate(spec, body_pointer, httpx.Response(200, content=request.content).json())

    # Response
    responses = _object(documented["responses"])
    assert str(operation.status) in responses
    response_pointer = f"/paths/{_escape(path)}/{method}/responses/{operation.status}/content/application~1json/schema"
    _validate(spec, response_pointer, operation.response)


def test_render_sends_a_body_even_without_values(spec: dict[str, JsonValue]) -> None:
    _, path, _ = _operations(spec)["renderTemplate"]
    with respx.mock(base_url=BASE_URL) as router:
        route = router.post(path.replace("{id}", payloads.TEMPLATE_ID)).respond(200, json=payloads.RENDERED_TEMPLATE)
        with Templr(api_key=API_KEY, base_url=BASE_URL) as client:
            client.templates.render(payloads.TEMPLATE_ID)
    assert route.calls.last.request.content == b"{}"


def test_authentication_matches_the_document(spec: dict[str, JsonValue]) -> None:
    schemes = _object(_object(spec["components"])["securitySchemes"])
    header = _object(schemes["ApiKeyHeader"])["name"]
    with respx.mock(base_url=BASE_URL) as router:
        route = router.get("/api/v1/assets").respond(200, json=payloads.ASSET_PAGE)
        with Templr(api_key=API_KEY, base_url=BASE_URL) as client:
            client.assets.list()
    assert isinstance(header, str)
    assert route.calls.last.request.headers[header] == API_KEY
