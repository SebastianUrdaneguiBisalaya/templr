# Templr

Templr is a self-hostable email template editor built on [React Email](https://react.email). People
who do not write code design emails in a minimalist visual editor; developers fetch the result as
HTML, or render it with their own data through a REST API and the official SDKs.

Templr does not send your emails: it is provider-agnostic. You render a template with Templr and send
the HTML with the email provider you already use.

> [!IMPORTANT]
> **Self-hosting is for personal, non-commercial use only.** Templr is source-available under the
> [PolyForm Noncommercial License 1.0.0](LICENSE). You may run your own instance for personal and
> other noncommercial purposes; you may not use it for any commercial purpose. Commercial use is
> available through the paid Templr cloud plans. The SDKs in [`sdks/`](sdks) are MIT licensed and can
> be used anywhere. See [License](#license).

## Features

- **Visual editor**: text, headings, lists, quotes, code, buttons, dividers, spacers, images,
  sections and columns, with a properties panel for spacing, colors, borders, alignment and more.
- **Ready-made sections**: headers, footers, avatars, lists, links, galleries, pricing, testimonials,
  stats, marketing, feedback and e-commerce blocks, inserted from the `/` menu or the side panel.
- **Reusable components**: design a header or a footer once and reuse it in every template;
  editing the component updates the templates that use it.
- **Variables**: placeholders such as `{{firstName}}` with fallbacks, filled in when rendering.
- **HTML blocks and import**: paste custom HTML (sanitized), or import an existing HTML email.
- **Dark mode colors** and a preview of the email in light and dark mode.
- **Versions**: publish versions of a template and render a specific one.
- **Images**: upload images to any S3-compatible bucket and reuse them across templates.
- **Export**: download any template as HTML ready to send.
- **REST API** with an OpenAPI 3.1 document, authenticated with workspace API keys (`read` or
  `write` scope, fixed expiration, per-workspace rate limit).
- **Official SDKs** for [TypeScript](sdks/typescript), [Python](sdks/python) and [Go](sdks/go).
- **Workspaces**: one instance serves many workspaces (for example an agency with several clients),
  each with members and roles: `owner`, `admin`, `editor` and `viewer`.
- **Audit log** of the changes made in a workspace.
- **Sign-in without passwords**: an email code or Google.
- **English and Spanish** interface.

## Stack

| Area            | Technology                                                                                |
| --------------- | ----------------------------------------------------------------------------------------- |
| App             | [Next.js](https://nextjs.org) (App Router) and [React](https://react.dev), TypeScript     |
| Editor          | [`@react-email/editor`](https://react.email) on [Tiptap](https://tiptap.dev)              |
| Rendering       | [React Email](https://react.email)                                                        |
| UI              | [shadcn/ui](https://ui.shadcn.com) components and [Tailwind CSS](https://tailwindcss.com) |
| Auth            | [Better Auth](https://better-auth.com) (email code, Google, organizations, API keys)      |
| Database        | [PostgreSQL](https://www.postgresql.org) with [Drizzle ORM](https://orm.drizzle.team)     |
| Validation      | [Zod](https://zod.dev)                                                                    |
| Storage         | Any S3-compatible bucket (AWS S3, Cloudflare R2, MinIO, Backblaze B2...)                  |
| Platform emails | SMTP, [Resend](https://resend.com) or [Mailgun](https://www.mailgun.com)                  |
| Tooling         | [Bun](https://bun.sh) workspaces, [Biome](https://biomejs.dev), `bun test`                |
| Deployment      | [Docker Compose](https://docs.docker.com/compose/)                                        |

## How it works

Templr is one Next.js app that serves both the editor and the API. The business logic lives in
packages, one per domain; the app only wires them together.

```mermaid
flowchart LR
    subgraph Clients
        Browser["Browser<br/>(editor)"]
        Backend["Your backend<br/>(SDK or HTTP)"]
    end

    subgraph Templr["Templr instance"]
        Web["Next.js app<br/>apps/web"]
        Packages["Domain packages<br/>packages/*"]
        Web --> Packages
    end

    Browser -- "pages, server actions" --> Web
    Backend -- "REST API /api/v1<br/>API key" --> Web
    Packages --> DB[("PostgreSQL")]
    Packages --> S3[("S3-compatible<br/>bucket")]
    Packages --> Mail["Email provider<br/>(platform emails)"]
    Browser -- "image uploads" --> S3
```

A template is stored as a JSON document of blocks. The same block definitions validate the document,
power the editor and render it to email-safe HTML, so what you see in the editor is what you send.

```mermaid
sequenceDiagram
    participant App as Your backend
    participant API as Templr REST API
    participant DB as PostgreSQL
    participant ESP as Your email provider

    App->>API: POST /api/v1/templates/{id}/render<br/>(API key, variable values)
    API->>DB: Load the template of the key's workspace
    API->>API: Fill the variables and render with React Email
    API-->>App: HTML (and plain text)
    App->>ESP: Send the email with that HTML
```

### Repository layout

```
apps/web/        Next.js app: pages, API route handlers, UI wiring
apps/www/        Next.js app of the public landing page
packages/
  api/           HTTP layer, REST API v1 handlers and OpenAPI document
  assets/        Image uploads to S3-compatible storage
  audit/         Audit log
  auth/          Better Auth: sessions, workspaces, roles, API keys
  components/    Reusable components of a workspace
  database/      Drizzle schema and migrations
  i18n/          English and Spanish translations
  logging/       Structured logging
  mailing/       Platform emails (sign-in codes, invitations, notifications)
  templates/     Template documents, presets, validation and rendering
  ui/            shadcn/ui components
sdks/            TypeScript, Python and Go SDKs (MIT)
```

## Self-hosting

> [!NOTE]
> Remember: a self-hosted instance may only be used for personal, non-commercial purposes.

### Requirements

- [Docker](https://docs.docker.com/get-docker/) with Docker Compose.
- An email provider for the platform emails (sign-in codes and invitations): any SMTP server,
  Resend or Mailgun.
- Optional: an S3-compatible bucket for image uploads, and a Google OAuth client for Google sign-in.
- Optional: an external PostgreSQL. By default a PostgreSQL container is bundled.

### Install

1. Clone the repository and create your configuration:

    ```bash
    git clone https://github.com/SebastianUrdaneguiBisalaya/templr.git
    cd templr
    cp .env.example .env
    ```

2. Edit `.env`. At least:
    - `BETTER_AUTH_SECRET`: a random secret, for example from `openssl rand -base64 32`.
    - `BETTER_AUTH_URL`: the public URL of your instance, for example `https://templr.example.com`.
    - `MAILING_PROVIDER`, `MAILING_FROM` and the variables of that provider, so sign-in codes can be
      sent.

    Every variable is documented in [`.env.example`](.env.example).

3. Build and start the stack:

    ```bash
    docker compose up -d --build
    ```

    This starts PostgreSQL, applies the database migrations and starts the app on port `3000` (change
    it with `PORT`). Open `BETTER_AUTH_URL`, sign up and create your first workspace.

### Configuration

| Topic           | Variables                                                                                                                   |
| --------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Database        | `COMPOSE_PROFILES`, `POSTGRES_*`, `DATABASE_URL`, `DATABASE_DIRECT_URL`                                                     |
| Auth            | `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`                                         |
| Platform emails | `MAILING_PROVIDER`, `MAILING_FROM`, `MAILING_REPLY_TO`, `SMTP_*`, `RESEND_*`, `MAILGUN_*`                                   |
| Image uploads   | `S3_BUCKET`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_PUBLIC_URL`, `S3_ENDPOINT`, `S3_FORCE_PATH_STYLE` |
| REST API        | `API_CORS_ORIGINS`                                                                                                          |
| Logging         | `LOG_LEVEL`                                                                                                                 |

- **Google sign-in** is optional: set both `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`, or neither to
  sign in with email codes only. Accounts created with Google cannot use email codes, so removing it
  later locks them out.
- **External PostgreSQL**: remove `bundled-db` from `COMPOSE_PROFILES` and set `DATABASE_URL`. If your
  provider gives a pooled URL (for example Neon), put it in `DATABASE_URL` and the direct URL in
  `DATABASE_DIRECT_URL`, which migrations use.
- **Image uploads**: the bucket must allow public reads of its objects (email clients load images
  without credentials) and CORS `POST` from your instance's origin. Without a bucket, uploads are
  disabled.
- **Health check**: `GET /api/health`.

### Update

```bash
git pull
docker compose up -d --build
```

Migrations run automatically before the app starts.

### Useful commands

`make help` lists every command. The most common ones: `make up`, `make down` and `make logs`.

## Using MCP

Every instance serves an MCP server at `/api/mcp` (Streamable HTTP), so an AI client can read your
workspace and create email drafts. Each workspace shows its URL in **Settings**.

- Claude and ChatGPT connect with OAuth: you sign in, pick a workspace and approve read or write
  access. Both reach your instance from their own servers, so `BETTER_AUTH_URL` must be its public
  HTTPS URL.
- Claude Code and Codex connect with a workspace API key, and also work with a local instance.

There is nothing extra to enable. Uploading images through MCP needs the same bucket as image uploads
in the app. See the [setup guide](https://templr.sebastianurdanegui.com/en/docs/mcp).

## Using the API

Create an API key in **API keys** inside your workspace, then call the API with the
`Authorization: Bearer <key>` header, or use an SDK:

```ts
import { Templr } from '@templr/sdk';

const templr = new Templr({ apiKey: process.env.TEMPLR_API_KEY ?? '', baseUrl: 'https://templr.example.com' });
const email = await templr.templates.render('template-id', { values: { firstName: 'Ada' } });

console.log(email.html); // The email HTML, ready to send with your provider
console.log(email.text); // The plain text version
```

Every instance serves its OpenAPI document at `/api/v1/openapi.json`. See the [SDKs](sdks) for
TypeScript, Python and Go.

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) and the
[Code of Conduct](CODE_OF_CONDUCT.md) first. To report a vulnerability, follow
[SECURITY.md](SECURITY.md); do not open a public issue.

## License

- **Templr** (everything in this repository except `sdks/`) is licensed under the
  [PolyForm Noncommercial License 1.0.0](LICENSE). You may use, self-host, change and share it for
  personal and other noncommercial purposes. Any commercial use is not allowed; it is available
  through the paid Templr cloud plans or a separate written license.
- **The SDKs** (`sdks/go`, `sdks/python` and `sdks/typescript`) are licensed under the MIT License;
  see the `LICENSE` file of each SDK.

Copyright (c) 2026 Sebastian Marat Urdanegui Bisalaya.
