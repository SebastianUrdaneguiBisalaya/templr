"""Behavior of the sync client: configuration, requests, models and errors."""

from __future__ import annotations

from datetime import UTC, datetime

import httpx
import pytest
import respx

from templr import (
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
    TemplateVersion,
    Templr,
    UnexpectedResponseError,
    __version__,
)

from . import payloads
from .conftest import API_KEY, BASE_URL

TEMPLATE_PATH = f"/api/v1/templates/{payloads.TEMPLATE_ID}"


class TestConfiguration:
    def test_rejects_an_empty_api_key(self) -> None:
        with pytest.raises(ValueError, match="api_key"):
            Templr(api_key=" ", base_url=BASE_URL)

    @pytest.mark.parametrize("base_url", ["templr.test", "ftp://templr.test", "/api", ""])
    def test_rejects_a_base_url_that_is_not_http(self, base_url: str) -> None:
        with pytest.raises(ValueError, match="base_url"):
            Templr(api_key=API_KEY, base_url=base_url)

    @respx.mock
    def test_strips_the_trailing_slash_and_keeps_a_path_prefix(self) -> None:
        route = respx.get("https://example.com/templr/api/v1/assets").respond(200, json=payloads.ASSET_PAGE)
        with Templr(api_key=API_KEY, base_url="https://example.com/templr/") as client:
            client.assets.list()
        assert route.called

    @respx.mock(base_url=BASE_URL)
    def test_sends_the_api_key_and_identifies_the_sdk(self, respx_mock: respx.MockRouter, client: Templr) -> None:
        route = respx_mock.get("/api/v1/assets").respond(200, json=payloads.ASSET_PAGE)
        client.assets.list()
        headers = route.calls.last.request.headers
        assert headers["x-api-key"] == API_KEY
        assert headers["accept"] == "application/json"
        assert headers["user-agent"] == f"templr-python/{__version__}"

    def test_does_not_close_an_http_client_it_did_not_create(self) -> None:
        http_client = httpx.Client()
        with Templr(api_key=API_KEY, base_url=BASE_URL, http_client=http_client):
            pass
        assert not http_client.is_closed
        http_client.close()

    @respx.mock(base_url=BASE_URL)
    def test_sends_requests_with_the_given_http_client(self, respx_mock: respx.MockRouter) -> None:
        route = respx_mock.get("/api/v1/assets").respond(200, json=payloads.ASSET_PAGE)
        with (
            httpx.Client(headers={"x-trace": "on"}) as http_client,
            Templr(api_key=API_KEY, base_url=BASE_URL, http_client=http_client) as client,
        ):
            client.assets.list()
        assert route.calls.last.request.headers["x-trace"] == "on"


class TestTemplates:
    @respx.mock(base_url=BASE_URL)
    def test_lists_published_templates(self, respx_mock: respx.MockRouter, client: Templr) -> None:
        route = respx_mock.get("/api/v1/templates").respond(200, json=payloads.TEMPLATE_VERSION_SUMMARY_PAGE)
        page = client.templates.list(cursor="cursor-1", limit=5)
        assert dict(route.calls.last.request.url.params) == {"cursor": "cursor-1", "limit": "5"}
        assert page.total == 21
        assert page.next_cursor == "cursor-2"
        assert page.items[0].template_id == payloads.TEMPLATE_ID
        assert page.items[0].published_at == datetime(2026, 11, 3, 8, 15, tzinfo=UTC)

    @respx.mock(base_url=BASE_URL)
    def test_lists_drafts(self, respx_mock: respx.MockRouter, client: Templr) -> None:
        route = respx_mock.get("/api/v1/templates").respond(200, json=payloads.TEMPLATE_SUMMARY_PAGE)
        page = client.templates.list_drafts()
        assert dict(route.calls.last.request.url.params) == {"draft": "true"}
        assert page.next_cursor is None
        assert page.items[0].name == "Welcome"

    @respx.mock(base_url=BASE_URL)
    def test_gets_the_published_version_with_its_document(self, respx_mock: respx.MockRouter, client: Templr) -> None:
        route = respx_mock.get(TEMPLATE_PATH).respond(200, json=payloads.TEMPLATE_VERSION)
        version = client.templates.get(payloads.TEMPLATE_ID)
        assert not route.calls.last.request.url.params
        assert isinstance(version, TemplateVersion)
        assert version.version == 3
        paragraph = version.document.content[0]
        assert paragraph.attrs == {"align": "left", "spacing": None}
        assert paragraph.content is not None
        assert paragraph.content[2].marks is not None
        assert paragraph.content[2].marks[0].type == "bold"

    @respx.mock(base_url=BASE_URL)
    def test_gets_the_draft(self, respx_mock: respx.MockRouter, client: Templr) -> None:
        route = respx_mock.get(TEMPLATE_PATH).respond(200, json=payloads.TEMPLATE)
        template = client.templates.get_draft(payloads.TEMPLATE_ID)
        assert dict(route.calls.last.request.url.params) == {"draft": "true"}
        assert template.updated_at.year == 2026

    @respx.mock(base_url=BASE_URL)
    def test_renders_with_values(self, respx_mock: respx.MockRouter, client: Templr) -> None:
        route = respx_mock.post(f"{TEMPLATE_PATH}/render").respond(200, json=payloads.RENDERED_TEMPLATE)
        email = client.templates.render(payloads.TEMPLATE_ID, values={"name": "Ada"}, draft=True)
        request = route.calls.last.request
        assert request.content == b'{"values":{"name":"Ada"}}'
        assert request.headers["content-type"] == "application/json"
        assert dict(request.url.params) == {"draft": "true"}
        assert email.text == "Hello Ada!"

    @respx.mock(base_url=BASE_URL)
    def test_escapes_ids_in_the_path(self, respx_mock: respx.MockRouter, client: Templr) -> None:
        route = respx_mock.get("/api/v1/templates/..%2Fassets").respond(404, json=payloads.error_body("not_found", "x"))
        with pytest.raises(NotFoundError):
            client.templates.get("../assets")
        assert route.called


class TestAssets:
    @respx.mock(base_url=BASE_URL)
    def test_upload_flow(self, respx_mock: respx.MockRouter, client: Templr) -> None:
        create = respx_mock.post("/api/v1/assets").respond(201, json=payloads.ASSET_UPLOAD)
        confirm = respx_mock.post(f"/api/v1/assets/{payloads.ASSET_ID}/confirm").respond(200, json=payloads.ASSET)

        upload = client.assets.create_upload(content_type="image/png", size_bytes=2048)
        asset = client.assets.confirm(upload.asset_id)

        assert create.calls.last.request.content == b'{"contentType":"image/png","sizeBytes":2048}'
        assert not confirm.calls.last.request.content
        assert upload.upload.fields["key"] == "assets/logo.png"
        assert asset.size_bytes == 2048

    @respx.mock(base_url=BASE_URL)
    def test_deletes(self, respx_mock: respx.MockRouter, client: Templr) -> None:
        respx_mock.delete(f"/api/v1/assets/{payloads.ASSET_ID}").respond(200, json=payloads.DELETED)
        assert client.assets.delete(payloads.ASSET_ID).id == payloads.ASSET_ID


class TestErrors:
    @pytest.mark.parametrize(
        ("status", "code", "error_class"),
        [
            (400, "validation_error", BadRequestError),
            (401, "unauthorized", AuthenticationError),
            (403, "forbidden", PermissionDeniedError),
            (404, "not_found", NotFoundError),
            (409, "upload_missing", ConflictError),
            (413, "payload_too_large", PayloadTooLargeError),
            (500, "render_failed", InternalServerError),
            (503, "storage_not_configured", InternalServerError),
        ],
    )
    @respx.mock(base_url=BASE_URL)
    def test_maps_error_statuses(
        self,
        respx_mock: respx.MockRouter,
        client: Templr,
        status: int,
        code: str,
        error_class: type[APIError],
    ) -> None:
        respx_mock.get(TEMPLATE_PATH).respond(status, json=payloads.error_body(code, "Nope.", ["a", "b"]))
        with pytest.raises(error_class) as caught:
            client.templates.get(payloads.TEMPLATE_ID)
        assert caught.value.status_code == status
        assert caught.value.code == code
        assert caught.value.message == "Nope."
        assert caught.value.issues == ("a", "b")
        assert str(caught.value) == f"{status} {code}: Nope."

    @respx.mock(base_url=BASE_URL)
    def test_rate_limit_carries_retry_after(self, respx_mock: respx.MockRouter, client: Templr) -> None:
        respx_mock.get(TEMPLATE_PATH).respond(
            429, json=payloads.error_body("rate_limited", "Slow down."), headers={"Retry-After": "12"}
        )
        with pytest.raises(RateLimitError) as caught:
            client.templates.get(payloads.TEMPLATE_ID)
        assert caught.value.retry_after == 12

    @respx.mock(base_url=BASE_URL)
    def test_error_without_a_templr_body(self, respx_mock: respx.MockRouter, client: Templr) -> None:
        respx_mock.get(TEMPLATE_PATH).respond(502, text="<html>Bad gateway</html>")
        with pytest.raises(InternalServerError) as caught:
            client.templates.get(payloads.TEMPLATE_ID)
        assert caught.value.code == "unknown_error"
        assert caught.value.issues == ()

    @respx.mock(base_url=BASE_URL)
    def test_unexpected_success_body(self, respx_mock: respx.MockRouter, client: Templr) -> None:
        respx_mock.get(TEMPLATE_PATH).respond(200, json={"id": "only"})
        with pytest.raises(UnexpectedResponseError) as caught:
            client.templates.get(payloads.TEMPLATE_ID)
        assert caught.value.code == "unexpected_response"
        assert caught.value.body == '{"id":"only"}'

    @respx.mock(base_url=BASE_URL)
    def test_timeout(self, respx_mock: respx.MockRouter, client: Templr) -> None:
        respx_mock.get(TEMPLATE_PATH).mock(side_effect=httpx.ReadTimeout("slow"))
        with pytest.raises(APITimeoutError) as caught:
            client.templates.get(payloads.TEMPLATE_ID)
        assert caught.value.code == "timeout"

    @respx.mock(base_url=BASE_URL)
    def test_connection_error(self, respx_mock: respx.MockRouter, client: Templr) -> None:
        respx_mock.get(TEMPLATE_PATH).mock(side_effect=httpx.ConnectError("refused"))
        with pytest.raises(APIConnectionError) as caught:
            client.templates.get(payloads.TEMPLATE_ID)
        assert caught.value.code == "connection_error"


def test_models_ignore_unknown_fields_and_are_immutable() -> None:
    version = TemplateVersion.model_validate({**payloads.TEMPLATE_VERSION, "newField": 1})  # type: ignore[dict-item]
    with pytest.raises(ValueError, match="frozen"):
        version.name = "Other"  # type: ignore[misc]
