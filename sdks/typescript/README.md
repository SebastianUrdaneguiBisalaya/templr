# Templr TypeScript SDK

The official TypeScript client for the [Templr](https://github.com/SebastianUrdaneguiBisalaya/templr) REST API.
Render the email templates your team designs in Templr from any JavaScript backend, with typed results
and typed errors.

- Written in TypeScript, with type declarations included
- Runs anywhere `fetch` exists: Node.js 20.19+, Bun, Deno, Cloudflare Workers and other edge runtimes
- ES module, with no dependency other than [Zod](https://zod.dev/)
- Every response is validated and returned as a frozen object, with `Date` timestamps

Templr does not send emails. Render a template with this SDK, then send the HTML and text with the email
provider you already use.

## Installation

```bash
npm install @templr/sdk
# or
bun add @templr/sdk
# or
pnpm add @templr/sdk
```

The package is ESM only. Node.js 20.19+ can also load it with `require()` from CommonJS code.

## Quick start

```ts
import { Templr } from '@templr/sdk';

const templr = new Templr({
	apiKey: process.env.TEMPLR_API_KEY ?? '',
	baseUrl: 'https://templr.example.com',
});

const email = await templr.templates.render('2b0f3a0e-6a1c-4d43-9a57-1f1f6b7d5e01', {
	values: { name: 'Ada' },
});

console.log(email.html); // The email HTML
console.log(email.text); // The plain text version
```

## Authentication

Every request is authenticated with a workspace API key and scoped to that workspace. Create keys in
Templr under the workspace settings.

- A `read` key can list, get and render templates, and list images.
- A `write` key can also upload and delete images.
- A key with the `audit` grant (given by an owner or admin when creating it) can also list the audit log.
- A key with the `billing` grant (given only by the workspace owner when creating it) can also list the payments
  of the owner's subscription.

Keys have a fixed expiration and are never renewed automatically. Keep them secret: use the SDK only on
your server, never in a browser or mobile app, and read the key from the environment instead of
hard-coding it.

`baseUrl` is the URL of your Templr instance, since Templr is self-hosted. If Templr is served under a
path, include it: `https://example.com/templr`.

## Usage

### Templates

By default the API serves the latest **published** version of each template. `listDrafts`, `getDraft`
and `draft: true` serve the draft editors are working on.

```ts
// Published templates, most recently published first
const page = await templr.templates.list({ limit: 50 });
for (const version of page.items) {
	console.log(version.templateId, version.name, version.version, version.publishedAt);
}

// Every template with its draft, most recently updated first
const drafts = await templr.templates.listDrafts();

// Oldest first: `order: 'asc'` (the default is 'desc')
const oldest = await templr.templates.list({ order: 'asc' });

// One template, with its document
const version = await templr.templates.get(templateId); // latest published version
const draft = await templr.templates.getDraft(templateId); // draft

// Render to HTML and plain text; missing values use the placeholder's fallback
const email = await templr.templates.render(templateId, { values: { name: 'Ada', plan: 'Pro' } });
const preview = await templr.templates.render(templateId, { draft: true, values: { name: 'Ada' } });
```

### Creating and updating templates

With a `write` key you can create templates and change their drafts. The document is TipTap JSON that
must match the `TemplateDocumentModel` schema of the OpenAPI document; otherwise the API answers with an
`UnprocessableEntityError` whose `issues` list every problem. Nothing is published: templates are
published from the editor, at the returned `editorUrl`.

```ts
const created = await templr.templates.create({
	document: { content: [{ content: [{ text: 'Hello', type: 'text' }], type: 'paragraph' }], type: 'doc' },
	name: 'Welcome',
}); // brandKitId: '...' for a brand kit other than the workspace default
console.log(created.editorUrl);

// Change the name, the document, the brand kit (null for the workspace default) or several of them
await templr.templates.update(created.id, { name: 'Welcome email' });
```

### Variables

The variables of a template are the values `render` takes. Each key appears once, in document order.

```ts
const variables = await templr.templates.listVariables(templateId); // { draft: true } for the draft
for (const variable of variables) {
	console.log(variable.key, variable.fallback); // fallback is null when nothing renders without a value
}

// Rename a variable of the draft, change its fallback (null for nothing) or both, at every occurrence.
// Requires a `write` key; published versions are not changed.
const variable = await templr.templates.updateVariable(templateId, 'name', { fallback: 'there', key: 'first_name' });
```

### Pagination

Lists return a `Page` with `items`, `total` (the size of the whole list) and `nextCursor`, which is
`null` on the last page. When listing templates with `order`, pass the same `order` with each
`cursor`.

```ts
let cursor: string | undefined;
do {
	const page = await templr.templates.list({ cursor, limit: 100 });
	for (const version of page.items) {
		// ...
	}
	cursor = page.nextCursor ?? undefined;
} while (cursor);
```

### Images

`upload` starts the upload, sends the file straight to the storage bucket and confirms it. It requires a
`write` key; accepted types are gif, jpeg, png and webp, up to 5 MiB. The file can be a `Uint8Array`
(such as a Node.js `Buffer`) or a `Blob`. The optional `name` is the file name shown in the workspace audit
log; a `File` sends its own name.

```ts
import { readFile } from 'node:fs/promises';

const asset = await templr.assets.upload(await readFile('logo.png'), { contentType: 'image/png', name: 'logo.png' });
console.log(asset.url);
```

The same three steps can also be run one by one:

```ts
const file = await readFile('logo.png');

// 1. Start the upload
const upload = await templr.assets.createUpload({ contentType: 'image/png', sizeBytes: file.byteLength });

// 2. Send the fields, then the file as the last field, to the bucket before `upload.expiresAt`
const form = new FormData();
for (const [name, value] of Object.entries(upload.upload.fields)) form.append(name, value);
form.append('file', new Blob([file], { type: 'image/png' }), 'logo.png');
const response = await fetch(upload.upload.url, { body: form, method: 'POST' });
if (!response.ok) throw new Error(`Upload failed with ${response.status}`);

// 3. Confirm it; the image is now listed, with its public URL
const confirmed = await templr.assets.confirm(upload.assetId);
```

The server reads the `width` and `height` of every confirmed image from the image itself, and stores a
small WebP preview (`previewUrl`, at most 256 pixels on its longest side).

An image can also be uploaded from a public URL: the server downloads it (PNG, JPEG, GIF or WebP, up to
5 MiB) and stores it. URLs that point to private addresses are refused with a `BadRequestError`.

```ts
const hero = await templr.assets.importFromUrl('https://images.example.com/hero.png', { description: 'Summer hero', name: 'hero.png' });
```

Images can be grouped in folders, searched by file name or description, described and moved:

```ts
const folders = await templr.assetFolders.list(); // [{ id, name, assetCount, ... }]
const inFolder = await templr.assets.list({ folder: folders[0].id, search: 'logo' });
const atRoot = await templr.assets.list({ folder: 'root' });

await templr.assets.update(asset.id, { description: 'Company logo', folderId: null }); // null moves it to the root
await templr.assets.delete(asset.id); // Templates that use it will show a broken image
```

### Audit log

With a key that has the `audit` grant, `auditEvents.list` returns one page of the workspace audit log,
newest first, and `auditEvents.listAll` iterates over every event, page by page. In the cloud only the
events within the audit history of the workspace owner's plan are listed.

```ts
for await (const event of templr.auditEvents.listAll({ limit: 100 })) {
	console.log(event.createdAt, event.actor.type, event.action, event.resourceType, event.metadata);
}
```

### Payments

With a key that has the `billing` grant, `payments.list` returns one page of the payments of the workspace
owner's subscription, newest first, and `payments.listAll` iterates over every payment, page by page. Each
payment has a `receiptUrl` that opens its receipt in the app, where the owner can print it as PDF (`null` when
the payment has no receipt: only approved payments get one).

```ts
for await (const payment of templr.payments.listAll({ limit: 100 })) {
	console.log(payment.paidAt ?? payment.createdAt, payment.status, payment.amount, payment.currency, payment.receiptUrl);
}
```

## Error handling

Every error thrown by the SDK extends `TemplrError` and has a machine-readable `code`. Errors returned by
the API are `APIError` subclasses chosen by HTTP status, with the `code`, `message` and validation
`issues` sent by the API.

```ts
import { APIConnectionError, APIError, NotFoundError, RateLimitError } from '@templr/sdk';

try {
	const email = await templr.templates.render(templateId, { values: { name: 'Ada' } });
} catch (error) {
	if (error instanceof NotFoundError) {
		// The template does not exist, belongs to another workspace, or was never published
	} else if (error instanceof RateLimitError) {
		// Retry after `error.retryAfter` seconds
	} else if (error instanceof APIError) {
		console.error(error.status, error.code, error.message, error.issues);
	} else if (error instanceof APIConnectionError) {
		// The server could not be reached, or the request timed out (`APITimeoutError`)
	} else {
		throw error;
	}
}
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

An error response without a Templr error body (for example, an HTML page from a proxy) throws the class
of its status with the code `unknown_error`. Invalid options (an empty `apiKey`, or a `baseUrl` that is
not an http(s) URL) throw a `TypeError` from the constructor.

## Configuration

```ts
const templr = new Templr({
	apiKey: process.env.TEMPLR_API_KEY ?? '',
	baseUrl: 'https://templr.example.com',
	timeoutMs: 10_000, // Milliseconds per request (default: 30 000)
	fetch: myFetch, // Optional: any fetch-compatible function (proxies, retries, logging...)
});
```

## Versioning

The SDK follows [Semantic Versioning](https://semver.org/) and is versioned independently of the Templr
app. Each release is tagged `sdks/typescript/vX.Y.Z`; see the [changelog](CHANGELOG.md).

## Development

The SDK lives in `sdks/typescript` of the Templr repository, outside the app's Bun workspaces, and uses
[Bun](https://bun.sh/) for installing and testing.

```bash
cd sdks/typescript
bun install --frozen-lockfile  # Install the exact versions of bun.lock
bun run lint                   # Biome, with the repository's rules
bun run typecheck              # Strict type checking
bun test                       # Tests (local only, no network)
bun run build                  # Compile to dist/
```

From the repository root, `make sdk-typescript-check` runs all of them, and `make sdk-typescript-spec`
refreshes `tests/openapi.json`, the copy of the API's OpenAPI document that the contract tests check the
SDK against. See [RELEASING.md](RELEASING.md) to publish a new version.

## License

[MIT](LICENSE). The Templr app itself is licensed under the PolyForm Noncommercial License 1.0.0 (see the root LICENSE).
