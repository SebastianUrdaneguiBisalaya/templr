"""Behavior of the sync client: configuration, requests, models and errors."""

from __future__ import annotations

import json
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
    TemplateVariable,
    TemplateVersion,
    Templr,
    UnexpectedResponseError,
    UnprocessableEntityError,
    UploadError,
    __version__,
)

from . import payloads
from .conftest import API_KEY, BASE_URL

TEMPLATE_PATH = f"/api/v1/templates/{payloads.TEMPLATE_ID}"
UPLOAD_URL = "https://bucket.example.com/"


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
    def test_lists_oldest_first(self, respx_mock: respx.MockRouter, client: Templr) -> None:
        # The drafts route is more specific, so it goes first.
        drafts = respx_mock.get("/api/v1/templates", params={"draft": "true"}).respond(
            200, json=payloads.TEMPLATE_SUMMARY_PAGE
        )
        published = respx_mock.get("/api/v1/templates").respond(200, json=payloads.TEMPLATE_VERSION_SUMMARY_PAGE)
        client.templates.list(order="asc")
        client.templates.list_drafts(cursor="cursor-1", order="asc")
        assert dict(published.calls.last.request.url.params) == {"order": "asc"}
        assert dict(drafts.calls.last.request.url.params) == {"cursor": "cursor-1", "draft": "true", "order": "asc"}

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


class TestTemplateVariables:
    @respx.mock(base_url=BASE_URL)
    def test_lists_the_variables_of_the_published_version(self, respx_mock: respx.MockRouter, client: Templr) -> None:
        route = respx_mock.get(f"{TEMPLATE_PATH}/variables").respond(200, json=payloads.TEMPLATE_VARIABLE_LIST)
        variables = client.templates.list_variables(payloads.TEMPLATE_ID)
        assert not route.calls.last.request.url.params
        assert variables == [
            TemplateVariable(key="name", fallback="there"),
            TemplateVariable(key="plan", fallback=None),
        ]

    @respx.mock(base_url=BASE_URL)
    def test_lists_the_variables_of_the_draft(self, respx_mock: respx.MockRouter, client: Templr) -> None:
        route = respx_mock.get(f"{TEMPLATE_PATH}/variables").respond(200, json=payloads.TEMPLATE_VARIABLE_LIST)
        client.templates.list_variables(payloads.TEMPLATE_ID, draft=True)
        assert dict(route.calls.last.request.url.params) == {"draft": "true"}

    @respx.mock(base_url=BASE_URL)
    def test_renames_a_variable(self, respx_mock: respx.MockRouter, client: Templr) -> None:
        route = respx_mock.patch(f"{TEMPLATE_PATH}/variables/name").respond(200, json=payloads.TEMPLATE_VARIABLE)
        variable = client.templates.update_variable(payloads.TEMPLATE_ID, "name", new_key="first_name")
        request = route.calls.last.request
        assert request.content == b'{"key":"first_name"}'
        assert request.headers["content-type"] == "application/json"
        assert variable.fallback == "there"

    @pytest.mark.parametrize(("fallback", "body"), [(None, b'{"fallback":null}'), ("friend", b'{"fallback":"friend"}')])
    @respx.mock(base_url=BASE_URL)
    def test_changes_or_clears_the_fallback(
        self, respx_mock: respx.MockRouter, client: Templr, fallback: str | None, body: bytes
    ) -> None:
        route = respx_mock.patch(f"{TEMPLATE_PATH}/variables/name").respond(200, json=payloads.TEMPLATE_VARIABLE)
        client.templates.update_variable(payloads.TEMPLATE_ID, "name", fallback=fallback)
        assert route.calls.last.request.content == body

    @respx.mock(base_url=BASE_URL)
    def test_raises_a_conflict_when_the_new_key_is_taken(self, respx_mock: respx.MockRouter, client: Templr) -> None:
        respx_mock.patch(f"{TEMPLATE_PATH}/variables/name").respond(
            409, json=payloads.error_body("conflict", "Another variable already has this key.")
        )
        with pytest.raises(ConflictError) as raised:
            client.templates.update_variable(payloads.TEMPLATE_ID, "name", new_key="plan")
        assert raised.value.code == "conflict"

    @respx.mock(base_url=BASE_URL)
    def test_creates_a_template_without_a_brand_kit_unless_one_is_given(
        self, respx_mock: respx.MockRouter, client: Templr
    ) -> None:
        route = respx_mock.post("/api/v1/templates").respond(201, json=payloads.SAVED_TEMPLATE)
        created = client.templates.create(name="Welcome", document=payloads.WRITTEN_DOCUMENT)
        assert json.loads(route.calls.last.request.content) == {
            "document": payloads.WRITTEN_DOCUMENT,
            "name": "Welcome",
        }
        assert created.editor_url == f"https://templr.example.com/templates/{payloads.TEMPLATE_ID}"
        assert created.brand_kit_id is None

    @respx.mock(base_url=BASE_URL)
    def test_updates_only_the_given_fields(self, respx_mock: respx.MockRouter, client: Templr) -> None:
        route = respx_mock.patch(TEMPLATE_PATH).respond(200, json=payloads.SAVED_TEMPLATE)
        client.templates.update(payloads.TEMPLATE_ID, brand_kit_id=None)
        assert route.calls.last.request.content == b'{"brandKitId":null}'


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
        assert asset.name == "logo.png"

    @respx.mock(base_url=BASE_URL)
    def test_sends_the_file_name(self, respx_mock: respx.MockRouter, client: Templr) -> None:
        create = respx_mock.post("/api/v1/assets").respond(201, json=payloads.ASSET_UPLOAD)

        client.assets.create_upload(content_type="image/png", size_bytes=2048, name="logo.png")

        assert create.calls.last.request.content == b'{"contentType":"image/png","sizeBytes":2048,"name":"logo.png"}'

    @respx.mock(base_url=BASE_URL)
    def test_reads_assets_without_a_file_name(self, respx_mock: respx.MockRouter, client: Templr) -> None:
        assert isinstance(payloads.ASSET, dict)
        older = {key: value for key, value in payloads.ASSET.items() if key != "name"}
        respx_mock.post(f"/api/v1/assets/{payloads.ASSET_ID}/confirm").respond(200, json=older)

        assert client.assets.confirm(payloads.ASSET_ID).name is None

    @respx.mock(base_url=BASE_URL)
    def test_reads_assets_of_older_instances(self, respx_mock: respx.MockRouter, client: Templr) -> None:
        assert isinstance(payloads.ASSET, dict)
        newer = {"previewUrl", "folderId", "description", "width", "height"}
        older = {key: value for key, value in payloads.ASSET.items() if key not in newer}
        respx_mock.post(f"/api/v1/assets/{payloads.ASSET_ID}/confirm").respond(200, json=older)

        asset = client.assets.confirm(payloads.ASSET_ID)

        assert asset.preview_url == asset.url
        assert (asset.folder_id, asset.description, asset.width, asset.height) == (None, None, None, None)

    @respx.mock(base_url=BASE_URL)
    def test_lists_by_folder_and_search(self, respx_mock: respx.MockRouter, client: Templr) -> None:
        route = respx_mock.get("/api/v1/assets").respond(200, json=payloads.ASSET_PAGE)

        client.assets.list(folder="root", search="logo")
        assert route.calls.last.request.url.params == httpx.QueryParams({"folder": "root", "search": "logo"})
        client.assets.list()
        assert not route.calls.last.request.url.params

    @respx.mock(base_url=BASE_URL)
    def test_imports_and_updates_sending_only_what_is_given(self, respx_mock: respx.MockRouter, client: Templr) -> None:
        imported = respx_mock.post("/api/v1/assets/import").respond(201, json=payloads.ASSET)
        updated = respx_mock.patch(f"/api/v1/assets/{payloads.ASSET_ID}").respond(200, json=payloads.ASSET)

        client.assets.import_from_url("https://images.example.com/logo.png")
        client.assets.update(payloads.ASSET_ID, folder_id=None)

        assert imported.calls.last.request.content == b'{"url":"https://images.example.com/logo.png"}'
        assert updated.calls.last.request.content == b'{"folderId":null}'

    @respx.mock(base_url=BASE_URL)
    def test_lists_the_folders(self, respx_mock: respx.MockRouter, client: Templr) -> None:
        respx_mock.get("/api/v1/asset-folders").respond(200, json=payloads.ASSET_FOLDER_LIST)

        assert [folder.name for folder in client.asset_folders.list()] == ["Summer sale"]

    @respx.mock
    def test_uploads_in_one_call(self, client: Templr) -> None:
        create = respx.post(f"{BASE_URL}/api/v1/assets").respond(201, json=payloads.ASSET_UPLOAD)
        bucket = respx.post(UPLOAD_URL).respond(204)
        confirm = respx.post(f"{BASE_URL}/api/v1/assets/{payloads.ASSET_ID}/confirm").respond(200, json=payloads.ASSET)

        asset = client.assets.upload(b"\x89PNG", content_type="image/png")

        assert create.calls.last.request.content == b'{"contentType":"image/png","sizeBytes":4}'
        request = bucket.calls.last.request
        assert "x-api-key" not in request.headers
        assert request.headers["content-type"].startswith("multipart/form-data")
        form = request.content
        assert form.index(b'name="key"') < form.index(b'name="policy"') < form.index(b'name="file"')
        assert b"Content-Type: image/png\r\n\r\n\x89PNG" in form
        assert confirm.called
        assert asset.id == payloads.ASSET_ID

    @respx.mock
    def test_upload_raises_when_the_bucket_rejects_the_file(self, client: Templr) -> None:
        respx.post(f"{BASE_URL}/api/v1/assets").respond(201, json=payloads.ASSET_UPLOAD)
        respx.post(UPLOAD_URL).respond(403, text="<Error><Code>AccessDenied</Code></Error>")
        confirm = respx.post(f"{BASE_URL}/api/v1/assets/{payloads.ASSET_ID}/confirm")

        with pytest.raises(UploadError) as raised:
            client.assets.upload(b"\x89PNG", content_type="image/png")

        assert raised.value.status_code == 403
        assert raised.value.code == "upload_failed"
        assert "AccessDenied" in raised.value.body
        assert not confirm.called

    @respx.mock
    def test_upload_raises_a_connection_error_when_the_bucket_is_unreachable(self, client: Templr) -> None:
        respx.post(f"{BASE_URL}/api/v1/assets").respond(201, json=payloads.ASSET_UPLOAD)
        respx.post(UPLOAD_URL).mock(side_effect=httpx.ConnectError("refused"))
        with pytest.raises(APIConnectionError, match="storage bucket"):
            client.assets.upload(b"\x89PNG", content_type="image/png")

    @respx.mock(base_url=BASE_URL)
    def test_deletes(self, respx_mock: respx.MockRouter, client: Templr) -> None:
        respx_mock.delete(f"/api/v1/assets/{payloads.ASSET_ID}").respond(200, json=payloads.DELETED)
        assert client.assets.delete(payloads.ASSET_ID).id == payloads.ASSET_ID


class TestAuditEvents:
    @respx.mock(base_url=BASE_URL)
    def test_lists_a_page(self, respx_mock: respx.MockRouter, client: Templr) -> None:
        route = respx_mock.get("/api/v1/audit-events").respond(200, json=payloads.AUDIT_EVENT_PAGE)

        page = client.audit_events.list(limit=10)

        assert route.calls.last.request.url.params["limit"] == "10"
        event = page.items[0]
        assert event.action == "template.updated"
        assert event.actor.type == "user"
        assert event.resource_exists is True
        assert event.metadata == {"documentChanged": True, "name": "Welcome"}
        assert event.created_at == datetime(2026, 12, 1, 10, tzinfo=UTC)

    @respx.mock(base_url=BASE_URL)
    def test_iterates_over_every_page(self, respx_mock: respx.MockRouter, client: Templr) -> None:
        assert isinstance(payloads.AUDIT_EVENT, dict)
        second = {"items": [{**payloads.AUDIT_EVENT, "id": "second"}], "nextCursor": None, "total": 2}
        route = respx_mock.get("/api/v1/audit-events").mock(
            side_effect=[
                httpx.Response(200, json={"items": [payloads.AUDIT_EVENT], "nextCursor": "next", "total": 2}),
                httpx.Response(200, json=second),
            ]
        )

        ids = [event.id for event in client.audit_events.list_all(limit=1)]

        assert ids == ["8f7e6d5c-4b3a-4291-8f7e-6d5c4b3a2918", "second"]
        assert [call.request.url.params.get("cursor") for call in route.calls] == [None, "next"]


class TestPayments:
    @respx.mock(base_url=BASE_URL)
    def test_lists_a_page(self, respx_mock: respx.MockRouter, client: Templr) -> None:
        route = respx_mock.get("/api/v1/payments").respond(200, json=payloads.PAYMENT_PAGE)

        page = client.payments.list(limit=10)

        assert route.calls.last.request.url.params["limit"] == "10"
        payment = page.items[0]
        assert payment.status == "approved"
        assert payment.amount == 19.9
        assert payment.amount_refunded == 0
        assert payment.card_last_four_digits == "4242"
        assert payment.paid_at == datetime(2026, 12, 1, 10, 0, 5, tzinfo=UTC)
        assert (
            payment.receipt_url == "https://app.example.com/subscription?receipt=3c2b1a09-8f7e-4d6c-9b5a-4f3e2d1c0b9a"
        )

    @respx.mock(base_url=BASE_URL)
    def test_reads_payments_without_a_receipt(self, respx_mock: respx.MockRouter, client: Templr) -> None:
        assert isinstance(payloads.PAYMENT, dict)
        pending = {**payloads.PAYMENT, "status": "pending", "paidAt": None, "receiptUrl": None}
        respx_mock.get("/api/v1/payments").respond(200, json={"items": [pending], "nextCursor": None, "total": 1})

        payment = client.payments.list().items[0]

        assert payment.paid_at is None
        assert payment.receipt_url is None

    @respx.mock(base_url=BASE_URL)
    def test_iterates_over_every_page(self, respx_mock: respx.MockRouter, client: Templr) -> None:
        assert isinstance(payloads.PAYMENT, dict)
        second = {"items": [{**payloads.PAYMENT, "id": "second"}], "nextCursor": None, "total": 2}
        route = respx_mock.get("/api/v1/payments").mock(
            side_effect=[
                httpx.Response(200, json={"items": [payloads.PAYMENT], "nextCursor": "next", "total": 2}),
                httpx.Response(200, json=second),
            ]
        )

        ids = [payment.id for payment in client.payments.list_all(limit=1)]

        assert ids == ["3c2b1a09-8f7e-4d6c-9b5a-4f3e2d1c0b9a", "second"]
        assert [call.request.url.params.get("cursor") for call in route.calls] == [None, "next"]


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
            (422, "invalid_document", UnprocessableEntityError),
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
