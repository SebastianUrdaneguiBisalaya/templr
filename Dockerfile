# syntax=docker/dockerfile:1

# Production image of Templr.
#   - target `migrator`: applies the Drizzle migrations and exits.
#   - target `runner` (default): the Next.js standalone server.

ARG NODE_VERSION=24
ARG BUN_VERSION=1.4.2

FROM oven/bun:${BUN_VERSION}-slim AS bun

# Node runs Next.js; Bun installs dependencies and runs workspace scripts.
FROM node:${NODE_VERSION}-slim AS base
COPY --from=bun /usr/local/bin/bun /usr/local/bin/bun
ENV HUSKY=0 \
	NEXT_TELEMETRY_DISABLED=1
WORKDIR /app

FROM base AS deps
COPY . .
RUN --mount=type=cache,target=/root/.bun/install/cache \
	bun install --frozen-lockfile

FROM deps AS migrator
WORKDIR /app/packages/database
CMD ["bun", "src/migrate.ts"]

FROM deps AS builder
# Placeholders that only satisfy the environment validation while building;
# the real values are read from the container environment at runtime.
RUN DATABASE_URL=postgres://build:build@localhost:5432/build \
	BETTER_AUTH_SECRET=build-only-placeholder-secret-0000000000 \
	BETTER_AUTH_URL=http://localhost:3000 \
	GOOGLE_CLIENT_ID=build \
	GOOGLE_CLIENT_SECRET=build \
	bun run --filter @templr/web build

FROM node:${NODE_VERSION}-slim AS runner
ENV NODE_ENV=production \
	NEXT_TELEMETRY_DISABLED=1 \
	HOSTNAME=0.0.0.0 \
	PORT=3000
WORKDIR /app
COPY --from=builder --chown=node:node /app/apps/web/.next/standalone ./
COPY --from=builder --chown=node:node /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=builder --chown=node:node /app/apps/web/public ./apps/web/public
USER node
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
