# AGENTS.md

Rules for any agent working in this repository.

## Project context

- Templr is a source-available email template editor built on React Email, under the PolyForm Noncommercial License 1.0.0 (root `LICENSE`): it can be self-hosted for personal, non-commercial use only; commercial use is offered through the paid cloud plans. The SDKs (`sdks/*`) are MIT.
- Non-developers design emails in a minimalist, Scandinavian-style UI built with shadcn components; no code needed.
- Multi-workspace: one instance serves many workspaces (e.g. an agency with several clients). Each workspace has members with roles `owner`, `admin`, `editor` (read and write, including updates and deletes) and `viewer` (read only).
- Templates can be downloaded as HTML or rendered through a REST API authenticated with API keys. Keys are scoped per workspace (`read` / `write`) and have a fixed expiration (preset days, custom date or never); they are never renewed automatically.
- Templr is provider-agnostic: it does not send the user's emails. Its own mailing only covers platform emails (sign-in codes, invitations, notifications).
- Runs with Docker Compose and the bundled PostgreSQL, or against an external PostgreSQL set via `DATABASE_URL`; when the provider pools connections (e.g. Neon), migrations use the direct URL in the optional `DATABASE_DIRECT_URL`.
- Planned: AI generation of templates with the user's own API keys, following a workspace brand kit.

## Architecture

- Next.js app in `apps/web`: frontend and backend (API route handlers). It has no landing page: `/` redirects to the templates or to sign-in.
- Public landing page: its own Next.js app in `apps/www`.
- Logic lives in `packages/*`, one package per domain, one folder per feature inside a package.
- `apps/*` only wires packages together; no business logic there.
- Auth: Better Auth (`packages/auth`), sign-in with an email OTP code or Google, no passwords; an account keeps the method that created it (no account linking); workspaces use its organization plugin.
- Database: PostgreSQL only, Drizzle ORM and migrations (`packages/database`).
- Reusable components (header, footer…) per workspace: `packages/components`.
- Internal mailing: `packages/mailing`.
- Waitlist stored in a private Google Sheet, with no dependency on other packages: `packages/waitlist`.
- Template document model and rendering to email HTML, pure and shared by workspace and platform templates: `packages/render`.
- Platform email templates (sign-in codes, invitations, receipts…), stored by key in `platform_templates`: `packages/platform-templates`.
- HTTP layer, REST API v1 handlers and OpenAPI document, server action operations: `packages/api`.
- Translations (English and Spanish): `packages/i18n`.
- UI components (shadcn): `packages/ui`.
- UI permissions: `@useguardrail/core` and `@useguardrail/react` in `apps/web/src/features/permissions`, with the roles of `packages/auth` (`ROLE_PERMISSIONS`). They only change what the UI shows; the backend enforces every action.

## Repository layout

```
apps/web/src/
  app/[lang]/     pages, localized by the proxy
  app/[lang]/(dashboard)/  authenticated pages: each page wraps its body in `WorkspaceGate`, which validates the session and provides `useCurrentUser()`; the layout always renders the page
  app/api/        route handlers
  features/<name>/  UI of one feature: components, form schemas, paths
  lib/            Next.js wiring only (server actions, cache, auth client, session, i18n, theme)
  proxy.ts        locale rewrite and session redirect
apps/www/src/
  app/[lang]/     the public landing page, localized by the proxy (English and Spanish, same fonts as apps/web)
  proxy.ts        locale rewrite
packages/<name>/
  src/index.ts    public API of the package
  src/<feature>/  one folder per feature
  package.json    exports, `typecheck` script, `catalog:` dependencies
```

## TypeScript

- Strict, end-to-end typing.
- Writing `any`, `unknown` or `never` is forbidden (enforced by the Biome plugin).
- External data (requests, env, database JSON, third-party responses) always goes through Zod; types are inferred from the schemas.
- Public package APIs return `{ ok, data } | { ok, error }` results instead of throwing.
- Errors are typed classes with a machine-readable `code`.
- No `as` casts unless justified in a comment.
- Use `readonly` in public types; prefer `interface` for object shapes and unions for variants.
- Document exported symbols with TSDoc.

## Monorepo

- Every package exports `src/index.ts` and has a `typecheck` script.
- Dependencies use the root catalog (`catalog:`).
- No circular dependencies between packages.
- After every change, run `bun run typecheck` (and `bun run lint`).

## Next.js

- Route handlers are thin: validate, authorize, delegate to a package.
- Server Components by default.

## Security

- `userId` always comes from the Better Auth session; never accept it from the client.
- Check workspace access first, then filter every query by `workspaceId`.
- Resources the caller cannot access return 404.
- Store only hashes of API keys.
- Deletes are soft deletes: users, members, API keys, templates (with their versions), components and assets are read and written through `live_*` views that hide deleted rows (`packages/database/src/schema/soft-delete.ts`). A migration that changes a column of one of those tables must re-create its view.

## Tests

- Use `bun test`.
- Tests only live in `packages/*` and the SDKs; never test the frontend (pages, components, `features/`). Not every file needs tests.
- Tests are fully local: no network, no third-party APIs.

## Way of working

- Every task goes through the `github` skill: issue, branch, commits, pull request to `main`. Never merge.
- Everything written in the repository is in English: code, comments, docs, issues, commits and pull requests. Reply to the user in Spanish.
- Never run visual tests; the user does them. Never install Playwright or Puppeteer.
- Never start the dev server or open localhost.
- Do not add code that was not requested; propose ideas and wait.
- Before building something large, look for a third-party library, suggest it and wait for approval before installing it.
- UI: use components from `packages/ui`; if one is missing, tell the user instead of creating it.
