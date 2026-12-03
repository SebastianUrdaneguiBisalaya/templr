# Contributing to Templr

Thank you for your interest in Templr. This guide explains how to set up the project, the rules the
code follows and how to propose a change.

By taking part you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md). To report a
vulnerability, read [SECURITY.md](SECURITY.md) instead of opening a public issue.

## Before you start

- **Open an issue first.** Every change starts from an issue that describes what and why, so it can
  be discussed before any code is written. Small fixes such as typos can go straight to a pull
  request.
- **Licensing of contributions.** Templr is licensed under the
  [PolyForm Noncommercial License 1.0.0](LICENSE), and the maintainer also offers it commercially
  through the paid Templr cloud plans. By submitting a contribution to anything outside `sdks/`, you
  confirm that you wrote it or have the right to submit it, and you grant the maintainer a perpetual,
  worldwide, royalty-free, irrevocable license to use, change, distribute and sublicense it under the
  project's license and under any other license, including commercial ones. Contributions to the SDKs
  (`sdks/`) are licensed under the MIT License of each SDK.
- Everything written in the repository is in **English**: code, comments, docs, issues, commits and
  pull requests.

## Project structure

Templr is a Bun monorepo:

- `apps/web`: the Next.js app (pages and API route handlers). It only wires packages together; it
  holds no business logic.
- `apps/www`: the Next.js app of the public landing page (`make dev-www`, port `3001`).
- `packages/*`: the logic, one package per domain and one folder per feature inside a package. Each
  package exports its public API from `src/index.ts`.
- `sdks/*`: the TypeScript, Python and Go SDKs, each with its own tooling.

See the [README](README.md#repository-layout) for what each package does.

## Development setup

Requirements: [Bun](https://bun.sh), [Docker](https://docs.docker.com/get-docker/) (for PostgreSQL)
and, for the SDKs, [uv](https://docs.astral.sh/uv/) (Python) and [Go](https://go.dev).

```bash
bun install
cp .env.example .env
```

Then either:

- run everything in Docker with file sync: `make dev-up` (stop it with `make dev-down`); or
- start only PostgreSQL in Docker, set `DATABASE_URL` to `localhost`, apply the migrations with
  `make db-migrate` and run the app with `make dev-web`.

The app runs on <http://localhost:3000>. `make help` lists every command.

## Code rules

The full rules are in [AGENTS.md](AGENTS.md). The most important ones:

- **TypeScript is strict end to end.** Writing `any`, `unknown` or `never` is not allowed, and `as`
  casts need a comment that justifies them.
- **External data goes through [Zod](https://zod.dev)**: requests, environment variables, database
  JSON and third-party responses. Types are inferred from the schemas.
- **Public package APIs return results** (`{ ok, data } | { ok, error }`) instead of throwing, and
  errors are typed classes with a machine-readable `code`.
- Exported symbols are documented with TSDoc.
- **Route handlers are thin**: validate, authorize and delegate to a package.
- **Security**: the user always comes from the session, never from the client; check workspace access
  first and filter every query by workspace; resources the caller cannot access return 404; store
  only hashes of API keys.
- **UI**: use the components of `packages/ui`. Every visible text goes through `packages/i18n`, in
  English and Spanish.
- **Dependencies** use exact versions from the root catalog (`catalog:` in each `package.json`).
  Propose new dependencies in the issue before adding them; only free, open source libraries are
  accepted.
- **No circular dependencies** between packages.

## Tests

- Tests use `bun test` and live in `packages/*` and the SDKs; the frontend (`apps/web`) is not tested.
- Tests are fully local: no network and no third-party APIs.
- Add tests for new logic and for every bug you fix.

## Checks

Run these before pushing; the Git hooks also run them (Biome on commit, type check and tests on push):

```bash
make typecheck   # type-check every workspace
make lint        # Biome lint and format check
make test        # all tests
```

If you change the REST API, also run `make openapi-check`, refresh the SDK copies of the OpenAPI
document (`make sdk-typescript-spec`, `make sdk-python-spec`, `make sdk-go-spec`) and update every SDK.
Each SDK has its own check: `make sdk-typescript-check`, `make sdk-python-check` and
`make sdk-go-check`.

## Workflow

1. **Branch** from an up-to-date `main`, one branch per issue, named `type/<issue-number>-short-title`,
   for example `fix/42-empty-variable-fallback`.
2. **Commit** with [Conventional Commits](https://www.conventionalcommits.org): `type(scope): subject`.
    - Types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`,
      `revert`.
    - The subject is imperative and lowercase, without a trailing period; the header is at most 72
      characters.
    - The optional body explains what and why. Breaking changes add `!` after the type or scope and a
      `BREAKING CHANGE:` footer.
3. **Open a pull request** to `main` with a title in the same format. Describe what changed and why,
   copy the checklist of the issue, explain how you tested it, and end with `Closes #<issue-number>`.
4. A maintainer reviews it. Only maintainers merge.

## Reporting bugs and requesting features

Open an issue with:

- for a bug: what you did, what you expected, what happened, and your version and setup (Docker,
  external PostgreSQL, browser...);
- for a feature: the problem it solves and how you would expect it to work.
