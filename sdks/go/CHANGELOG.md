# Changelog

All notable changes to the Templr Go SDK are documented here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the SDK follows
[Semantic Versioning](https://semver.org/spec/v2.0.0.html). Releases are tagged `sdks/go/vX.Y.Z`.

## [Unreleased]

## [0.4.0] - 2026-12-05

### Added

- `Templates.Create` and `Templates.Update` to create templates as drafts and change their name, document or
  brand kit, with `CreateTemplateParams`, `UpdateTemplateParams` and `SavedTemplate`. They return
  `EditorURL`, the link that opens the template in the editor, and require a `write` key.
- `ErrUnprocessable` for 422 responses: a template document that does not match the document model
  (`invalid_document`), with every problem in `APIError.Issues`.
- `BrandKitID` field in `Template` (nil for the workspace default brand kit, or when the instance does not
  return it).
- `AssetFolders.List` to list the image folders of the workspace, with `AssetFolder`.
- `Folder` and `Search` fields in `ListParams`, used by `Assets.List`: the images of one folder (`"root"` for
  those outside every folder) and those whose file name or description contains a text.
- `Assets.ImportFromURL` to upload an image from a public URL (`ImportAssetParams`), and `Assets.Update` to
  change its description and folder (`UpdateAssetParams`). Both require a `write` key.
- `Description`, `FolderID`, `Width`, `Height` and `PreviewURL` fields in `Asset`. Sizes in pixels are read
  by the server from the image; `PreviewURL` is the image `URL` with instances that do not return previews.

## [0.3.0] - 2026-12-04

### Added

- `Name` field in `CreateUploadParams` and the `WithFileName` option of `Assets.Upload`: the file name shown in
  the workspace audit log.
- `Name` field in `Asset` (nil when the image was uploaded without one, or by an instance that does not return
  it).
- `AuditEvents.List` and `AuditEvents.ListAll` (an `iter.Seq2`) to read the workspace audit log, newest
  first, with the `AuditEvent` and `AuditActor` types. They require a key with the `audit` grant.
- `Payments.List` and `Payments.ListAll` (an `iter.Seq2`) to read the payments of the workspace owner's
  subscription, newest first, with the `Payment` type and the `ReceiptURL` of each receipt. They require a key
  with the `billing` grant, which only the workspace owner can give.

## [0.2.0] - 2026-12-03

### Added

- `Order` field in `ListParams` (`SortDesc`, the default, or `SortAsc`) for `Templates.List` and
  `Templates.ListDrafts`, to list the oldest templates first, with the `SortOrder` type. `Assets.List` ignores it.

## [0.1.0] - 2026-12-03

### Added

- `Client` for the Templr REST API v1, authenticated with a workspace API key, with `WithHTTPClient` and
  `WithTimeout` options. Every method takes a `context.Context`.
- Templates: `List`, `ListDrafts`, `Get`, `GetDraft`, `Render`, `ListVariables` and `UpdateVariable`.
- Assets: `List`, `Upload`, `CreateUpload`, `Confirm` and `Delete`. `Upload` starts an upload, sends the file
  to the storage bucket and confirms it in one call.
- `GetOpenAPIDocument` to read the OpenAPI document served by an instance.
- Typed models for every response, checked for required fields.
- `APIError` with the API's machine-readable `Code`, sentinel errors for `errors.Is` (`ErrNotFound`,
  `ErrRateLimited`...), `ConnectionError` and `UnexpectedResponseError`.
- `UploadError`, returned when the storage bucket rejects the file of an upload.
