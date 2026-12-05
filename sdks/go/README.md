# Templr Go SDK

[![Go Reference](https://pkg.go.dev/badge/github.com/SebastianUrdaneguiBisalaya/templr/sdks/go.svg)](https://pkg.go.dev/github.com/SebastianUrdaneguiBisalaya/templr/sdks/go)

The official Go client for the [Templr](https://github.com/SebastianUrdaneguiBisalaya/templr) REST API.
Render the email templates your team designs in Templr from any Go service, with typed results and
typed errors.

- Go 1.25+
- No dependencies outside the standard library
- Every method takes a `context.Context`
- Errors work with `errors.Is` and `errors.As`

Templr does not send emails. Render a template with this SDK, then send the HTML and text with the email
provider you already use.

## Installation

```bash
go get github.com/SebastianUrdaneguiBisalaya/templr/sdks/go
```

The package is named `templr`:

```go
import templr "github.com/SebastianUrdaneguiBisalaya/templr/sdks/go"
```

## Quick start

```go
package main

import (
	"context"
	"fmt"
	"log"
	"os"

	templr "github.com/SebastianUrdaneguiBisalaya/templr/sdks/go"
)

func main() {
	client, err := templr.NewClient(os.Getenv("TEMPLR_API_KEY"), "https://templr.example.com")
	if err != nil {
		log.Fatal(err)
	}

	email, err := client.Templates.Render(context.Background(), "2b0f3a0e-6a1c-4d43-9a57-1f1f6b7d5e01", &templr.RenderParams{
		Values: map[string]string{"name": "Ada"},
	})
	if err != nil {
		log.Fatal(err)
	}

	fmt.Println(email.HTML) // The email HTML
	fmt.Println(email.Text) // The plain text version
}
```

## Authentication

Every request is authenticated with a workspace API key and scoped to that workspace. Create keys in
Templr under the workspace settings.

- A `read` key can list, get and render templates, and list images.
- A `write` key can also upload and delete images.
- A key with the `audit` grant (given by an owner or admin when creating it) can also list the audit log.
- A key with the `billing` grant (given only by the workspace owner when creating it) can also list the payments
  of the owner's subscription.

Keys have a fixed expiration and are never renewed automatically. Keep them secret: read the key from the
environment or a secret manager instead of hard-coding it.

The second argument of `NewClient` is the URL of your Templr instance, since Templr is self-hosted. If
Templr is served under a path, include it: `https://example.com/templr`.

## Usage

### Templates

By default the API serves the latest **published** version of each template. `ListDrafts`, `GetDraft`
and `RenderParams.Draft` serve the draft editors are working on.

```go
ctx := context.Background()

// Published templates, most recently published first
page, err := client.Templates.List(ctx, &templr.ListParams{Limit: 50})
for _, version := range page.Items {
	fmt.Println(version.TemplateID, version.Name, version.Version, version.PublishedAt)
}

// Every template with its draft, most recently updated first
drafts, err := client.Templates.ListDrafts(ctx, nil)

// Oldest first: Order templr.SortAsc (the default is templr.SortDesc)
oldest, err := client.Templates.List(ctx, &templr.ListParams{Order: templr.SortAsc})

// One template, with its document
version, err := client.Templates.Get(ctx, templateID)     // latest published version
draft, err := client.Templates.GetDraft(ctx, templateID) // draft

// Render to HTML and plain text; missing values use the placeholder's fallback
email, err := client.Templates.Render(ctx, templateID, &templr.RenderParams{
	Values: map[string]string{"name": "Ada", "plan": "Pro"},
})
preview, err := client.Templates.Render(ctx, templateID, &templr.RenderParams{Draft: true})
```

### Creating and updating templates

With a `write` key you can create templates and change their drafts. The document is TipTap JSON that
must match the `TemplateDocumentModel` schema of the OpenAPI document; otherwise the error matches
`ErrUnprocessable` and its `Issues` list every problem. Nothing is published: templates are published
from the editor, at the returned `EditorURL`.

```go
created, err := client.Templates.Create(ctx, templr.CreateTemplateParams{
	Name:     "Welcome",
	Document: json.RawMessage(`{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Hello"}]}]}`),
	// BrandKitID: &brandKitID for a brand kit other than the workspace default
})
fmt.Println(created.EditorURL)

// Change the name, the document, the brand kit (DefaultBrandKit: true for the workspace default) or several of them
_, err = client.Templates.Update(ctx, created.ID, templr.UpdateTemplateParams{Name: "Welcome email"})
```

### Variables

The variables of a template are the values `Render` takes. Each key appears once, in document order.

```go
variables, err := client.Templates.ListVariables(ctx, templateID, nil) // &templr.ListVariablesParams{Draft: true} for the draft
for _, variable := range variables {
	fmt.Println(variable.Key, variable.Fallback) // Fallback is nil when nothing renders without a value
}

// Rename a variable of the draft, change its fallback or both, at every occurrence.
// Requires a `write` key; published versions are not changed.
fallback := "there"
variable, err := client.Templates.UpdateVariable(ctx, templateID, "name", templr.UpdateVariableParams{
	Key:      "first_name",
	Fallback: &fallback, // or ClearFallback: true for nothing
})
```

### Pagination

Lists return a `*Page[T]` with `Items`, `Total` (the size of the whole list) and `NextCursor`, which is
empty on the last page. When listing templates with `Order`, keep the same `Order` with each `Cursor`.

```go
params := &templr.ListParams{Limit: 100}
for {
	page, err := client.Templates.List(ctx, params)
	if err != nil {
		return err
	}
	for _, version := range page.Items {
		// ...
	}
	if page.NextCursor == "" {
		break
	}
	params.Cursor = page.NextCursor
}
```

### Images

`Upload` starts the upload, sends the file straight to the storage bucket and confirms it. It requires a
`write` key; accepted types are gif, jpeg, png and webp, up to 5 MiB.

```go
file, err := os.ReadFile("logo.png")
asset, err := client.Assets.Upload(ctx, file, templr.ImagePNG, templr.WithFileName("logo.png"))
fmt.Println(asset.URL)
```

The same three steps can also be run one by one:

```go
// 1. Start the upload
upload, err := client.Assets.CreateUpload(ctx, templr.CreateUploadParams{
	ContentType: templr.ImagePNG,
	SizeBytes:   int64(len(file)),
})

// 2. Send the fields, then the file as the last field, to the bucket before upload.ExpiresAt
var body bytes.Buffer
form := multipart.NewWriter(&body)
for name, value := range upload.Upload.Fields {
	form.WriteField(name, value)
}
part, err := form.CreateFormFile("file", "logo.png")
part.Write(file)
form.Close()
res, err := http.Post(upload.Upload.URL, form.FormDataContentType(), &body)
// Check res.StatusCode is 2xx

// 3. Confirm it; the image is now listed, with its public URL
confirmed, err := client.Assets.Confirm(ctx, upload.AssetID)
```

The server reads the `Width` and `Height` of every confirmed image from the image itself, and stores a
small WebP preview (`PreviewURL`, at most 256 pixels on its longest side).

An image can also be uploaded from a public URL: the server downloads it (PNG, JPEG, GIF or WebP, up to
5 MiB) and stores it. URLs that point to private addresses are refused with an error matching
`ErrBadRequest`.

```go
hero, err := client.Assets.ImportFromURL(ctx, templr.ImportAssetParams{URL: "https://images.example.com/hero.png", Description: "Summer hero"})
```

Images can be grouped in folders, searched by file name or description, described and moved:

```go
folders, err := client.AssetFolders.List(ctx) // []AssetFolder{{ID, Name, AssetCount, ...}}
inFolder, err := client.Assets.List(ctx, &templr.ListParams{Folder: folders[0].ID, Search: "logo"})
atRoot, err := client.Assets.List(ctx, &templr.ListParams{Folder: "root"})

description := "Company logo"
_, err = client.Assets.Update(ctx, asset.ID, templr.UpdateAssetParams{Description: &description, MoveToRoot: true})
_, err = client.Assets.Delete(ctx, asset.ID) // Templates that use it will show a broken image
```

### Audit log

With a key that has the `audit` grant, `AuditEvents.List` returns one page of the workspace audit log,
newest first, and `AuditEvents.ListAll` iterates over every event, page by page. In the cloud only the
events within the audit history of the workspace owner's plan are listed.

```go
for event, err := range client.AuditEvents.ListAll(ctx, 100) {
	if err != nil {
		return err
	}
	fmt.Println(event.CreatedAt, event.Actor.Type, event.Action, event.ResourceType, event.Metadata)
}
```

### Payments

With a key that has the `billing` grant, `Payments.List` returns one page of the payments of the workspace
owner's subscription, newest first, and `Payments.ListAll` iterates over every payment, page by page. Each
payment has a `ReceiptURL` that opens its receipt in the app, where the owner can print it as PDF (nil when
the payment has no receipt: only approved payments get one).

```go
for payment, err := range client.Payments.ListAll(ctx, 100) {
	if err != nil {
		return err
	}
	fmt.Println(payment.CreatedAt, payment.Status, payment.Amount, payment.Currency, payment.ReceiptURL)
}
```

## Error handling

Errors returned by the API are `*templr.APIError` values with the HTTP `StatusCode` and the
machine-readable `Code`, `Message` and validation `Issues` sent by the API. Match them by status with
`errors.Is` and the sentinel errors, or read their fields with `errors.As`:

```go
email, err := client.Templates.Render(ctx, templateID, nil)

var apiErr *templr.APIError
var connErr *templr.ConnectionError
switch {
case errors.Is(err, templr.ErrNotFound):
	// The template does not exist, belongs to another workspace, or was never published
case errors.Is(err, templr.ErrRateLimited) && errors.As(err, &apiErr):
	// Retry after apiErr.RetryAfter
case errors.As(err, &apiErr):
	log.Println(apiErr.StatusCode, apiErr.Code, apiErr.Message, apiErr.Issues)
case errors.As(err, &connErr):
	// The server could not be reached, or connErr.Timeout() is true
case err != nil:
	return err
}
```

| Sentinel             | Status | API codes                                                                                      |
| -------------------- | ------ | ---------------------------------------------------------------------------------------------- |
| `ErrBadRequest`      | 400    | `invalid_input`, `validation_error`                                                            |
| `ErrUnauthorized`    | 401    | `unauthorized`                                                                                 |
| `ErrForbidden`       | 403    | `forbidden`                                                                                    |
| `ErrNotFound`        | 404    | `not_found`                                                                                    |
| `ErrConflict`        | 409    | `upload_missing`, `conflict`                                                                   |
| `ErrPayloadTooLarge` | 413    | `payload_too_large`                                                                            |
| `ErrUnprocessable`   | 422    | `invalid_document`                                                                             |
| `ErrRateLimited`     | 429    | `rate_limited`                                                                                 |
| `ErrServer`          | 5xx    | `internal_error`, `database_error`, `render_failed`, `storage_error`, `storage_not_configured` |

The SDK also returns:

- `*templr.ConnectionError` with `Code` `connection_error`, or `timeout` when the client timeout expired.
- `*templr.UploadError` with `Code` `upload_failed`, when the storage bucket rejects the file sent by
  `Assets.Upload`.
- `*templr.UnexpectedResponseError` with `Code` `unexpected_response`, when the server answered with a
  body this SDK does not understand.
- An `*APIError` with `Code` `unknown_error` for an error response without a Templr error body (for
  example, an HTML page from a proxy).
- The error of your own context, as is, when it is canceled or its deadline passes.
- From `NewClient`, an error matching `templr.ErrInvalidOptions` when the API key is empty or the base
  URL is not an http(s) URL.

## Configuration

```go
client, err := templr.NewClient(apiKey, "https://templr.example.com",
	templr.WithTimeout(10*time.Second),                            // Per request (default: 30s); 0 disables it
	templr.WithHTTPClient(&http.Client{Transport: myTransport}),   // Optional: proxies, custom TLS, retries...
)
```

A `Client` is safe for concurrent use; create it once and reuse it.

## Versioning

The SDK follows [Semantic Versioning](https://semver.org/) and is versioned independently of the Templr
app. Each release is tagged `sdks/go/vX.Y.Z`; see the [changelog](CHANGELOG.md).

## Development

The SDK lives in `sdks/go` of the Templr repository, as its own Go module. Its only dependency,
[`santhosh-tekuri/jsonschema`](https://github.com/santhosh-tekuri/jsonschema), is used by the contract
tests and is never compiled into your programs.

```bash
cd sdks/go
gofmt -l .                                                # Formatting (prints nothing when clean)
go vet ./...                                              # Vet
go run honnef.co/go/tools/cmd/staticcheck@v0.8.2 ./...    # Staticcheck
go test -race ./...                                       # Tests and examples (local only, no network)
```

From the repository root, `make sdk-go-check` runs all of them, and `make sdk-go-spec` refreshes
`testdata/openapi.json`, the copy of the API's OpenAPI document that the contract tests check the SDK
against. See [RELEASING.md](RELEASING.md) to publish a new version.

## License

[MIT](LICENSE). The Templr app itself is licensed under the PolyForm Noncommercial License 1.0.0 (see the root LICENSE).
