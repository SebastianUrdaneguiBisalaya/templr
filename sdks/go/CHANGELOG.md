# Changelog

All notable changes to the Templr Go SDK are documented here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the SDK follows
[Semantic Versioning](https://semver.org/spec/v2.0.0.html). Releases are tagged `sdks/go/vX.Y.Z`.

## [Unreleased]

## [0.1.0]

### Added

- `Client` for the Templr REST API v1, authenticated with a workspace API key, with `WithHTTPClient` and
  `WithTimeout` options. Every method takes a `context.Context`.
- Templates: `List`, `ListDrafts`, `Get`, `GetDraft` and `Render`.
- Assets: `List`, `CreateUpload`, `Confirm` and `Delete`.
- `GetOpenAPIDocument` to read the OpenAPI document served by an instance.
- Typed models for every response, checked for required fields.
- `APIError` with the API's machine-readable `Code`, sentinel errors for `errors.Is` (`ErrNotFound`,
  `ErrRateLimited`...), `ConnectionError` and `UnexpectedResponseError`.
