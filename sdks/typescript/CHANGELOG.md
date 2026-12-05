# Changelog

All notable changes to the Templr TypeScript SDK are documented here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the SDK follows
[Semantic Versioning](https://semver.org/spec/v2.0.0.html). Releases are tagged `sdks/typescript/vX.Y.Z`.

## [Unreleased]

## [0.4.0] - 2026-12-05

### Added

- `templates.create` and `templates.update` to create templates as drafts and change their name, document
  or brand kit, with the `CreateTemplateOptions`, `UpdateTemplateOptions` and `SavedTemplate` types. They
  return `editorUrl`, the link that opens the template in the editor, and require a `write` key.
- `UnprocessableEntityError` for 422 responses: a template document that does not match the document
  model (`invalid_document`), with every problem in `issues`.
- `brandKitId` field in `Template` (`null` for the workspace default brand kit, or when the instance does
  not return it).
- `assetFolders.list` to list the image folders of the workspace, with the `AssetFolder` type.
- `folder` and `search` options in `assets.list`: the images of one folder (`root` for those outside every
  folder) and those whose file name or description contains a text (`ListAssetsOptions`).
- `assets.importFromUrl` to upload an image from a public URL (`ImportAssetOptions`), and `assets.update`
  to change its description and folder (`UpdateAssetOptions`). Both require a `write` key.
- `description`, `folderId`, `width`, `height` and `previewUrl` fields in `Asset`. Sizes in pixels are read
  by the server from the image; `previewUrl` is the image `url` with instances that do not return previews.

## [0.3.0] - 2026-12-04

### Added

- `name` option in `assets.upload` and `assets.createUpload`: the file name shown in the workspace audit log.
  `upload` sends the name of a `File` by default.
- `name` field in `Asset` (`null` when the image was uploaded without one, or by an instance that does not
  return it).
- `auditEvents.list` and `auditEvents.listAll` to read the workspace audit log, newest first, with the
  `AuditEvent` type. They require a key with the `audit` grant.
- `payments.list` and `payments.listAll` to read the payments of the workspace owner's subscription, newest
  first, with the `Payment` type and the `receiptUrl` of each receipt. They require a key with the `billing`
  grant, which only the workspace owner can give.

## [0.2.0] - 2026-12-03

### Added

- `order` option (`'desc'`, the default, or `'asc'`) in `templates.list` and `templates.listDrafts` to list the
  oldest templates first, with the `SortOrder` and `ListTemplatesOptions` types.

## [0.1.0] - 2026-12-03

### Added

- `Templr` client for the Templr REST API v1, authenticated with a workspace API key. It runs anywhere
  `fetch` exists: Node.js 20.19+, Bun, Deno and edge runtimes.
- Templates: `list`, `listDrafts`, `get`, `getDraft`, `render`, `listVariables` and `updateVariable`.
- Assets: `list`, `upload`, `createUpload`, `confirm` and `delete`. `upload` starts an upload, sends the file
  to the storage bucket and confirms it in one call.
- `getOpenApiDocument` to read the OpenAPI document served by an instance.
- Responses validated with Zod, returned as frozen objects with `Date` timestamps.
- Typed errors with a machine-readable `code`, one class per HTTP status family.
- `UploadError`, thrown when the storage bucket rejects the file of an upload.
