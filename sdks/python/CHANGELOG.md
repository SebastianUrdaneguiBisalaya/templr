# Changelog

All notable changes to the Templr Python SDK are documented here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the SDK follows
[Semantic Versioning](https://semver.org/spec/v2.0.0.html). Releases are tagged `sdks/python/vX.Y.Z`.

## [Unreleased]

### Added

- Templates: `list_variables` and `update_variable`, with the `TemplateVariable` model.
- Assets: `upload`, which starts an upload, sends the file to the storage bucket and confirms it in one call.
- `UploadError`, raised when the storage bucket rejects the file of an upload.

## [0.1.0]

### Added

- `Templr` and `AsyncTemplr` clients for the Templr REST API v1, authenticated with a workspace API key.
- Templates: `list`, `list_drafts`, `get`, `get_draft` and `render`.
- Assets: `list`, `create_upload`, `confirm` and `delete`.
- `get_openapi_document` to read the OpenAPI document served by an instance.
- Typed, immutable Pydantic models for every response.
- Typed errors with a machine-readable `code`, one class per HTTP status family.
