# Templr Python SDK

The official Python client for the [Templr](https://github.com/SebastianUrdaneguiBisalaya/templr) REST API.
Render the email templates your team designs in Templr from any Python backend, with typed models,
typed errors, and sync and async clients.

- Python 3.11+
- Fully typed (`py.typed`): your editor autocompletes every method and model
- Sync (`Templr`) and async (`AsyncTemplr`) clients, built on [httpx](https://www.python-httpx.org/)
- Immutable [Pydantic](https://docs.pydantic.dev/) models for every response

Templr does not send emails. Render a template with this SDK, then send the HTML and text with the email
provider you already use.

## Installation

```bash
pip install templr
# or
uv add templr
```

## Quick start

```python
from templr import Templr

with Templr(api_key="tmpl_...", base_url="https://templr.example.com") as client:
    email = client.templates.render(
        "2b0f3a0e-6a1c-4d43-9a57-1f1f6b7d5e01",
        values={"name": "Ada"},
    )

print(email.html)  # The email HTML
print(email.text)  # The plain text version
```

## Authentication

Every request is authenticated with a workspace API key and scoped to that workspace. Create keys in
Templr under the workspace settings.

- A `read` key can list, get and render templates, and list images.
- A `write` key can also upload and delete images.
- A key with the `audit` grant (given by an owner or admin when creating it) can also list the audit log.
- A key with the `billing` grant (given only by the workspace owner when creating it) can also list the payments
  of the owner's subscription.

Keys have a fixed expiration and are never renewed automatically. Keep them secret: use them only on
your server, never in a browser or mobile app. Read the key from the environment instead of hard-coding
it:

```python
import os

from templr import Templr

client = Templr(api_key=os.environ["TEMPLR_API_KEY"], base_url=os.environ["TEMPLR_BASE_URL"])
```

`base_url` is the URL of your Templr instance, since Templr is self-hosted. If Templr is served under a
path, include it: `https://example.com/templr`.

## Usage

### Templates

By default the API serves the latest **published** version of each template. The `*_draft` methods and
`draft=True` serve the draft editors are working on.

```python
# Published templates, most recently published first
page = client.templates.list(limit=50)
for version in page.items:
    print(version.template_id, version.name, version.version, version.published_at)

# Every template with its draft, most recently updated first
drafts = client.templates.list_drafts()

# Oldest first: order="asc" (the default is "desc")
oldest = client.templates.list(order="asc")

# One template, with its document
version = client.templates.get(template_id)  # latest published version
draft = client.templates.get_draft(template_id)  # draft

# Render to HTML and plain text; missing values use the placeholder's fallback
email = client.templates.render(template_id, values={"name": "Ada", "plan": "Pro"})
preview = client.templates.render(template_id, values={"name": "Ada"}, draft=True)
```

### Creating and updating templates

With a `write` key you can create templates and change their drafts. The document is TipTap JSON that
must match the `TemplateDocumentModel` schema of the OpenAPI document; otherwise the API answers with an
`UnprocessableEntityError` whose `issues` list every problem. Nothing is published: templates are
published from the editor, at the returned `editor_url`.

```python
created = client.templates.create(
    name="Welcome",
    document={"type": "doc", "content": [{"type": "paragraph", "content": [{"type": "text", "text": "Hello"}]}]},
)  # brand_kit_id="..." for a brand kit other than the workspace default
print(created.editor_url)

# Change the name, the document, the brand kit (None for the workspace default) or several of them
client.templates.update(created.id, name="Welcome email")
```

### Variables

The variables of a template are the values `render` takes. Each key appears once, in document order.

```python
for variable in client.templates.list_variables(template_id):  # draft=True for the draft
    print(variable.key, variable.fallback)  # fallback is None when nothing renders without a value

# Rename a variable of the draft, change its fallback (None for nothing) or both, at every occurrence.
# Requires a `write` key; published versions are not changed.
variable = client.templates.update_variable(template_id, "name", new_key="first_name", fallback="there")
```

### Pagination

Lists return a `Page` with `items`, `total` (the size of the whole list) and `next_cursor`, which is
`None` on the last page. When listing templates with `order`, pass the same `order` with each `cursor`.

```python
cursor = None
while True:
    page = client.templates.list(cursor=cursor, limit=100)
    for version in page.items:
        ...
    if page.next_cursor is None:
        break
    cursor = page.next_cursor
```

### Images

`upload` starts the upload, sends the file straight to the storage bucket and confirms it. It requires a
`write` key; accepted types are gif, jpeg, png and webp, up to 5 MiB. The optional `name` is the file name shown
in the workspace audit log.

```python
from pathlib import Path

asset = client.assets.upload(Path("logo.png").read_bytes(), content_type="image/png", name="logo.png")
print(asset.url)
```

The same three steps can also be run one by one:

```python
import httpx

content = Path("logo.png").read_bytes()

# 1. Start the upload
upload = client.assets.create_upload(content_type="image/png", size_bytes=len(content))

# 2. Send the fields, then the file as the last field, to the bucket before `upload.expires_at`
response = httpx.post(
    upload.upload.url,
    data=upload.upload.fields,
    files={"file": ("logo.png", content, "image/png")},
)
response.raise_for_status()

# 3. Confirm it; the image is now listed, with its public URL
asset = client.assets.confirm(upload.asset_id)
```

The server reads the `width` and `height` of every confirmed image from the image itself, and stores a
small WebP preview (`preview_url`, at most 256 pixels on its longest side).

An image can also be uploaded from a public URL: the server downloads it (PNG, JPEG, GIF or WebP, up to
5 MiB) and stores it. URLs that point to private addresses are refused with a `BadRequestError`.

```python
hero = client.assets.import_from_url("https://images.example.com/hero.png", description="Summer hero")
```

Images can be grouped in folders, searched by file name or description, described and moved:

```python
folders = client.asset_folders.list()  # [AssetFolder(id=..., name=..., asset_count=...)]
in_folder = client.assets.list(folder=folders[0].id, search="logo")
at_root = client.assets.list(folder="root")

client.assets.update(asset.id, description="Company logo", folder_id=None)  # None moves it to the root
client.assets.delete(asset.id)  # Templates that use it will show a broken image
```

### Audit log

With a key that has the `audit` grant, `audit_events.list` returns one page of the workspace audit log,
newest first, and `audit_events.list_all` iterates over every event, page by page. In the cloud only the
events within the audit history of the workspace owner's plan are listed.

```python
for event in client.audit_events.list_all(limit=100):
    print(event.created_at, event.actor.type, event.action, event.resource_type, event.metadata)
```

### Payments

With a key that has the `billing` grant, `payments.list` returns one page of the payments of the workspace
owner's subscription, newest first, and `payments.list_all` iterates over every payment, page by page. Each
payment has a `receipt_url` that opens its receipt in the app, where the owner can print it as PDF (`None`
when the payment has no receipt: only approved payments get one).

```python
for payment in client.payments.list_all(limit=100):
    print(payment.paid_at or payment.created_at, payment.status, payment.amount, payment.currency, payment.receipt_url)
```

### Async

`AsyncTemplr` has the same methods as `Templr`, as coroutines:

```python
import asyncio

from templr import AsyncTemplr


async def main() -> None:
    async with AsyncTemplr(api_key="tmpl_...", base_url="https://templr.example.com") as client:
        email = await client.templates.render(template_id, values={"name": "Ada"})
        print(email.html)


asyncio.run(main())
```

## Error handling

Every error raised by the SDK inherits from `TemplrError` and has a machine-readable `code`. Errors
returned by the API are `APIError` subclasses chosen by HTTP status, with the `code`, `message` and
validation `issues` sent by the API.

```python
from templr import APIConnectionError, APIError, NotFoundError, RateLimitError

try:
    email = client.templates.render(template_id, values={"name": "Ada"})
except NotFoundError:
    ...  # The template does not exist, belongs to another workspace, or was never published
except RateLimitError as error:
    ...  # Retry after `error.retry_after` seconds
except APIError as error:
    print(error.status_code, error.code, error.message, error.issues)
except APIConnectionError:
    ...  # The server could not be reached, or the request timed out (`APITimeoutError`)
```

| Error                      | Status | API codes                                                                                      |
| -------------------------- | ------ | ---------------------------------------------------------------------------------------------- |
| `BadRequestError`          | 400    | `invalid_input`, `validation_error`                                                            |
| `AuthenticationError`      | 401    | `unauthorized`                                                                                 |
| `PermissionDeniedError`    | 403    | `forbidden`                                                                                    |
| `NotFoundError`            | 404    | `not_found`                                                                                    |
| `ConflictError`            | 409    | `upload_missing`, `conflict`                                                                   |
| `PayloadTooLargeError`     | 413    | `payload_too_large`                                                                            |
| `UnprocessableEntityError` | 422    | `invalid_document`                                                                             |
| `RateLimitError`           | 429    | `rate_limited`                                                                                 |
| `InternalServerError`      | 5xx    | `internal_error`, `database_error`, `render_failed`, `storage_error`, `storage_not_configured` |
| `UploadError`              | bucket | `upload_failed`: the storage bucket rejected the file sent by `assets.upload`                  |
| `APIConnectionError`       | none   | `connection_error`                                                                             |
| `APITimeoutError`          | none   | `timeout`                                                                                      |
| `UnexpectedResponseError`  | 2xx    | `unexpected_response`: the server answered with a body this SDK does not understand            |

An error response without a Templr error body (for example, an HTML page from a proxy) raises the
class of its status with the code `unknown_error`.

## Configuration

```python
import httpx

from templr import Templr

client = Templr(
    api_key="tmpl_...",
    base_url="https://templr.example.com",
    timeout=10.0,  # Seconds per request (default: 30)
    http_client=httpx.Client(proxy="http://proxy.internal:8080"),  # Optional: your own httpx client
)
```

The SDK closes the HTTP client it creates when you call `close()` or leave the `with` block. It never
closes an `http_client` you pass in.

## Versioning

The SDK follows [Semantic Versioning](https://semver.org/) and is versioned independently of the Templr
app. Each release is tagged `sdks/python/vX.Y.Z`; see the [changelog](CHANGELOG.md).

## Development

The SDK lives in `sdks/python` of the Templr repository and uses [uv](https://docs.astral.sh/uv/). The
virtual environment (`.venv`) and the package cache (`.uv-cache`) stay inside this folder: deleting
them removes everything the SDK installed.

```bash
cd sdks/python
uv sync --locked                 # Create .venv with the exact versions of uv.lock
uv run ruff check                # Lint
uv run ruff format --check       # Formatting
uv run mypy                      # Strict type checking
uv run pytest                    # Tests (local only, no network)
```

From the repository root, `make sdk-python-check` runs all of them, and `make sdk-python-spec` refreshes
`tests/openapi.json`, the copy of the API's OpenAPI document that the contract tests check the SDK
against. See [RELEASING.md](RELEASING.md) to publish a new version.

## License

[MIT](LICENSE). The Templr app itself is licensed under the PolyForm Noncommercial License 1.0.0 (see the root LICENSE).
