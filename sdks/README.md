# Templr SDKs

Official clients for the Templr REST API v1. They let you list, get and render templates and manage
their images from your own backend, authenticated with a workspace API key.

| Language   | Package                                                                                                                           | Install                                                       | Release tag              | Docs                                                                  |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- | ------------------------ | --------------------------------------------------------------------- |
| TypeScript | [`@templr/sdk`](https://www.npmjs.com/package/@templr/sdk) on npm                                                                 | `npm install @templr/sdk`                                     | `sdks/typescript/vX.Y.Z` | [README](typescript/README.md) · [Releasing](typescript/RELEASING.md) |
| Python     | [`templr`](https://pypi.org/project/templr/) on PyPI                                                                              | `pip install templr`                                          | `sdks/python/vX.Y.Z`     | [README](python/README.md) · [Releasing](python/RELEASING.md)         |
| Go         | [`github.com/SebastianUrdaneguiBisalaya/templr/sdks/go`](https://pkg.go.dev/github.com/SebastianUrdaneguiBisalaya/templr/sdks/go) | `go get github.com/SebastianUrdaneguiBisalaya/templr/sdks/go` | `sdks/go/vX.Y.Z`         | [README](go/README.md) · [Releasing](go/RELEASING.md)                 |

For any other language, call the REST API directly or generate a client from its OpenAPI document,
served by every instance at `/api/v1/openapi.json`.

## Shared conventions

Every SDK follows the same rules, so they behave alike and can be maintained together:

- **Contract**: the OpenAPI document of the API, generated from the Zod schemas of the route handlers, is
  the single source of truth. Each SDK keeps a copy of it (`make sdk-<language>-spec` refreshes it) and
  its contract tests check the method, path, query, body and response of every operation against it.
  When the API changes, refresh the copies and update every SDK.
- **Written by hand**, idiomatic for each language, with typed results and typed errors that carry the
  machine-readable `code` sent by the API.
- **Tests are local**: no network and no running Templr instance.
- **License**: MIT, while the Templr app is under the PolyForm Noncommercial License 1.0.0 (personal, non-commercial use only).
- **Versioning**: [Semantic Versioning](https://semver.org/), independent of the app and of each other.
  The version lives in each SDK and is checked against the release tag.
- **Releases**: publishing a GitHub Release with a tag `sdks/<language>/vX.Y.Z` runs the release
  workflow of that SDK only (`.github/workflows/<language>-sdk-release.yml`). It runs every check and
  then publishes; pushes never publish anything. Each `RELEASING.md` explains the steps and any
  one-time setup.
- **Supply chain**: dependencies are vetted before they are added and pinned for development, GitHub
  Actions are pinned to commit SHAs, and PyPI and npm use Trusted Publishing instead of stored tokens.

## Adding an SDK

A Rust SDK is out of scope for now; it, or an SDK for another language, can be added if users ask for
it. A new SDK lives in `sdks/<language>`, follows the conventions above, and adds:

- a copy of the OpenAPI document with contract tests, and a `make sdk-<language>-spec` target;
- a `make sdk-<language>-check` target that runs its linters and tests;
- a README, a `CHANGELOG.md` and a `RELEASING.md`;
- a release workflow triggered only by published releases tagged `sdks/<language>/vX.Y.Z`;
- a row in the table above.
