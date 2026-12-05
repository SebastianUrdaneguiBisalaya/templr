# Changelog

All notable changes to the Templr Python SDK are documented here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the SDK follows
[Semantic Versioning](https://semver.org/spec/v2.0.0.html). Releases are tagged `sdks/python/vX.Y.Z`.

## [Unreleased]

## [0.4.0] - 2026-12-05

### Added

- `templates.create` and `templates.update` (also on `AsyncTemplr`) to create templates as drafts and change
  their name, document or brand kit, with the `SavedTemplate` model. They return `editor_url`, the link that
  opens the template in the editor, and require a `write` key.
- `UnprocessableEntityError` for 422 responses: a template document that does not match the document model
  (`invalid_document`), with every problem in `issues`.
- `brand_kit_id` field in `Template` (`None` for the workspace default brand kit, or when the instance does
  not return it).
- `asset_folders.list` (also on `AsyncTemplr`) to list the image folders of the workspace, with the
  `AssetFolder` model.
- `folder` and `search` arguments in `assets.list`: the images of one folder (`"root"` for those outside every
  folder) and those whose file name or description contains a text.
- `assets.import_from_url` to upload an image from a public URL, and `assets.update` to change its
  description and folder, sync and async. Both require a `write` key.
- `description`, `folder_id`, `width`, `height` and `preview_url` fields in `Asset`. Sizes in pixels are read
  by the server from the image; `preview_url` is the image `url` with instances that do not return previews.

## [0.3.0] - 2026-12-04

### Added

- `name` argument in `assets.upload` and `assets.create_upload`, sync and async: the file name shown in the
  workspace audit log.
- `name` field in `Asset` (`None` when the image was uploaded without one, or by an instance that does not
  return it).
- `audit_events.list` and `audit_events.list_all`, sync and async, to read the workspace audit log, newest
  first, with the `AuditEvent` and `AuditActor` models. They require a key with the `audit` grant.
- `payments.list` and `payments.list_all`, sync and async, to read the payments of the workspace owner's
  subscription, newest first, with the `Payment` model and the `receipt_url` of each receipt. They require a
  key with the `billing` grant, which only the workspace owner can give.

## [0.2.0] - 2026-12-03

### Added

- `order` argument (`"desc"`, the default, or `"asc"`) in `templates.list` and `templates.list_drafts`, sync and
  async, to list the oldest templates first, with the `SortOrder` type.

## [0.1.0] - 2026-12-03

### Added

- `Templr` and `AsyncTemplr` clients for the Templr REST API v1, authenticated with a workspace API key.
- Templates: `list`, `list_drafts`, `get`, `get_draft`, `render`, `list_variables` and `update_variable`.
- Assets: `list`, `upload`, `create_upload`, `confirm` and `delete`. `upload` starts an upload, sends the file
  to the storage bucket and confirms it in one call.
- `get_openapi_document` to read the OpenAPI document served by an instance.
- Typed, immutable Pydantic models for every response.
- Typed errors with a machine-readable `code`, one class per HTTP status family.
- `UploadError`, raised when the storage bucket rejects the file of an upload.
