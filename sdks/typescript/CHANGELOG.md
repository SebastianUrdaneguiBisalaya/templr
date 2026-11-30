# Changelog

All notable changes to the Templr TypeScript SDK are documented here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the SDK follows
[Semantic Versioning](https://semver.org/spec/v2.0.0.html). Releases are tagged `sdks/typescript/vX.Y.Z`.

## [Unreleased]

## [0.1.0]

### Added

- `Templr` client for the Templr REST API v1, authenticated with a workspace API key. It runs anywhere
  `fetch` exists: Node.js 20.19+, Bun, Deno and edge runtimes.
- Templates: `list`, `listDrafts`, `get`, `getDraft` and `render`.
- Assets: `list`, `createUpload`, `confirm` and `delete`.
- `getOpenApiDocument` to read the OpenAPI document served by an instance.
- Responses validated with Zod, returned as frozen objects with `Date` timestamps.
- Typed errors with a machine-readable `code`, one class per HTTP status family.
