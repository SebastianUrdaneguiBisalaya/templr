"""Behavior of the async client; it shares requests and errors with the sync one."""

from __future__ import annotations

import httpx
import pytest
import respx

from templr import APITimeoutError, AsyncTemplr, NotFoundError

from . import payloads
from .conftest import API_KEY, BASE_URL

pytestmark = pytest.mark.anyio

TEMPLATE_PATH = f"/api/v1/templates/{payloads.TEMPLATE_ID}"


@respx.mock(base_url=BASE_URL)
async def test_templates(respx_mock: respx.MockRouter, async_client: AsyncTemplr) -> None:
    respx_mock.get("/api/v1/templates").respond(200, json=payloads.TEMPLATE_VERSION_SUMMARY_PAGE)
    respx_mock.get(TEMPLATE_PATH).respond(200, json=payloads.TEMPLATE_VERSION)
    render = respx_mock.post(f"{TEMPLATE_PATH}/render").respond(200, json=payloads.RENDERED_TEMPLATE)

    page = await async_client.templates.list()
    version = await async_client.templates.get(payloads.TEMPLATE_ID)
    email = await async_client.templates.render(payloads.TEMPLATE_ID, values={"name": "Ada"})

    assert page.total == 21
    assert version.version == 3
    assert email.html.startswith("<!DOCTYPE html>")
    assert render.calls.last.request.headers["x-api-key"] == API_KEY


@respx.mock(base_url=BASE_URL)
async def test_drafts(respx_mock: respx.MockRouter, async_client: AsyncTemplr) -> None:
    respx_mock.get("/api/v1/templates", params={"draft": "true"}).respond(200, json=payloads.TEMPLATE_SUMMARY_PAGE)
    respx_mock.get(TEMPLATE_PATH, params={"draft": "true"}).respond(200, json=payloads.TEMPLATE)

    assert (await async_client.templates.list_drafts()).total == 1
    assert (await async_client.templates.list_drafts(order="asc")).total == 1
    assert respx_mock.calls.last.request.url.params["order"] == "asc"
    assert (await async_client.templates.get_draft(payloads.TEMPLATE_ID)).name == "Welcome"


@respx.mock(base_url=BASE_URL)
async def test_template_variables(respx_mock: respx.MockRouter, async_client: AsyncTemplr) -> None:
    listing = respx_mock.get(f"{TEMPLATE_PATH}/variables").respond(200, json=payloads.TEMPLATE_VARIABLE_LIST)
    update = respx_mock.patch(f"{TEMPLATE_PATH}/variables/name").respond(200, json=payloads.TEMPLATE_VARIABLE)

    variables = await async_client.templates.list_variables(payloads.TEMPLATE_ID, draft=True)
    variable = await async_client.templates.update_variable(payloads.TEMPLATE_ID, "name", fallback=None)

    assert dict(listing.calls.last.request.url.params) == {"draft": "true"}
    assert [item.key for item in variables] == ["name", "plan"]
    assert update.calls.last.request.content == b'{"fallback":null}'
    assert variable.key == "name"


@respx.mock
async def test_upload(async_client: AsyncTemplr) -> None:
    respx.post(f"{BASE_URL}/api/v1/assets").respond(201, json=payloads.ASSET_UPLOAD)
    bucket = respx.post("https://bucket.example.com/").respond(204)
    respx.post(f"{BASE_URL}/api/v1/assets/{payloads.ASSET_ID}/confirm").respond(200, json=payloads.ASSET)

    asset = await async_client.assets.upload(b"GIF89a", content_type="image/gif")

    assert "x-api-key" not in bucket.calls.last.request.headers
    assert asset.id == payloads.ASSET_ID


@respx.mock(base_url=BASE_URL)
async def test_assets(respx_mock: respx.MockRouter, async_client: AsyncTemplr) -> None:
    respx_mock.get("/api/v1/assets").respond(200, json=payloads.ASSET_PAGE)
    respx_mock.post("/api/v1/assets").respond(201, json=payloads.ASSET_UPLOAD)
    respx_mock.post(f"/api/v1/assets/{payloads.ASSET_ID}/confirm").respond(200, json=payloads.ASSET)
    respx_mock.delete(f"/api/v1/assets/{payloads.ASSET_ID}").respond(200, json=payloads.DELETED)

    assert (await async_client.assets.list()).total == 1
    upload = await async_client.assets.create_upload(content_type="image/webp", size_bytes=10)
    assert (await async_client.assets.confirm(upload.asset_id)).id == payloads.ASSET_ID
    assert (await async_client.assets.delete(upload.asset_id)).id == payloads.ASSET_ID


@respx.mock(base_url=BASE_URL)
async def test_audit_events(respx_mock: respx.MockRouter, async_client: AsyncTemplr) -> None:
    assert isinstance(payloads.AUDIT_EVENT, dict)
    second = {"items": [{**payloads.AUDIT_EVENT, "id": "second"}], "nextCursor": None, "total": 2}
    respx_mock.get("/api/v1/audit-events").mock(
        side_effect=[
            httpx.Response(200, json=payloads.AUDIT_EVENT_PAGE),
            httpx.Response(200, json={"items": [payloads.AUDIT_EVENT], "nextCursor": "next", "total": 2}),
            httpx.Response(200, json=second),
        ]
    )

    assert (await async_client.audit_events.list()).total == 1
    assert [event.id async for event in async_client.audit_events.list_all()] == [
        "8f7e6d5c-4b3a-4291-8f7e-6d5c4b3a2918",
        "second",
    ]


@respx.mock(base_url=BASE_URL)
async def test_payments(respx_mock: respx.MockRouter, async_client: AsyncTemplr) -> None:
    assert isinstance(payloads.PAYMENT, dict)
    second = {"items": [{**payloads.PAYMENT, "id": "second"}], "nextCursor": None, "total": 2}
    respx_mock.get("/api/v1/payments").mock(
        side_effect=[
            httpx.Response(200, json=payloads.PAYMENT_PAGE),
            httpx.Response(200, json={"items": [payloads.PAYMENT], "nextCursor": "next", "total": 2}),
            httpx.Response(200, json=second),
        ]
    )

    assert (await async_client.payments.list()).total == 1
    assert [payment.id async for payment in async_client.payments.list_all()] == [
        "3c2b1a09-8f7e-4d6c-9b5a-4f3e2d1c0b9a",
        "second",
    ]


@respx.mock(base_url=BASE_URL)
async def test_openapi_document(respx_mock: respx.MockRouter, async_client: AsyncTemplr) -> None:
    respx_mock.get("/api/v1/openapi.json").respond(200, json={"openapi": "3.1.0"})
    assert (await async_client.get_openapi_document())["openapi"] == "3.1.0"


@respx.mock(base_url=BASE_URL)
async def test_errors(respx_mock: respx.MockRouter, async_client: AsyncTemplr) -> None:
    respx_mock.get(TEMPLATE_PATH).respond(404, json=payloads.error_body("not_found", "Template not found."))
    with pytest.raises(NotFoundError):
        await async_client.templates.get(payloads.TEMPLATE_ID)

    respx_mock.get(TEMPLATE_PATH).mock(side_effect=httpx.ConnectTimeout("slow"))
    with pytest.raises(APITimeoutError):
        await async_client.templates.get(payloads.TEMPLATE_ID)


async def test_does_not_close_an_http_client_it_did_not_create() -> None:
    http_client = httpx.AsyncClient()
    async with AsyncTemplr(api_key=API_KEY, base_url=BASE_URL, http_client=http_client):
        pass
    assert not http_client.is_closed
    await http_client.aclose()
