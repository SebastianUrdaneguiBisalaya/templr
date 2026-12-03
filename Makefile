.DEFAULT_GOAL := help
.PHONY: help install dev-web dev-www build test openapi-check sdk-python-spec sdk-python-install sdk-python-check sdk-typescript-spec sdk-typescript-install sdk-typescript-check sdk-go-spec sdk-go-check docs-openapi-spec typecheck lint format check auth-generate db-generate db-migrate db-studio up down logs dev-up dev-down clean

help: ## List available targets
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*## "} {printf "  \033[36m%-14s\033[0m %s\n", $$1, $$2}'

install: ## Install all workspace dependencies
	bun install

dev-web: ## Run the web app (Next dev server, :3000)
	bun run dev:web

dev-www: ## Run the landing page (Next dev server, :3001)
	bun run dev:www

build: ## Build every workspace
	bun run build

test: ## Run all tests (bun test)
	bun run test

openapi-check: ## Validate the OpenAPI document against the OpenAPI 3.1 specification
	bun test packages/api/src/v1/openapi-spec.test.ts

sdk-python-spec: ## Copy the OpenAPI document into the Python SDK contract tests
	cd packages/api && bun -e "import { buildOpenApiDocument } from './src/v1/openapi'; console.log(JSON.stringify(buildOpenApiDocument(), null, 2))" > ../../sdks/python/tests/openapi.json

sdk-python-install: ## Create the Python SDK virtual environment (sdks/python/.venv)
	cd sdks/python && uv sync --locked

sdk-python-check: ## Lint, type-check and test the Python SDK
	cd sdks/python && uv run --locked ruff check && uv run --locked ruff format --check && uv run --locked mypy && uv run --locked pytest

sdk-typescript-spec: ## Copy the OpenAPI document into the TypeScript SDK contract tests
	cd packages/api && bun -e "import { buildOpenApiDocument } from './src/v1/openapi'; console.log(JSON.stringify(buildOpenApiDocument(), null, 2))" > ../../sdks/typescript/tests/openapi.json

sdk-typescript-install: ## Install the TypeScript SDK dependencies (sdks/typescript/node_modules)
	cd sdks/typescript && bun install --frozen-lockfile

sdk-typescript-check: ## Lint, type-check, test and build the TypeScript SDK
	cd sdks/typescript && bun run check && bun run build

sdk-go-spec: ## Copy the OpenAPI document into the Go SDK contract tests
	cd packages/api && bun -e "import { buildOpenApiDocument } from './src/v1/openapi'; console.log(JSON.stringify(buildOpenApiDocument(), null, 2))" > ../../sdks/go/testdata/openapi.json

sdk-go-check: ## Format-check, vet, lint and test the Go SDK
	cd sdks/go && test -z "$$(gofmt -l .)" && go vet ./... && go run honnef.co/go/tools/cmd/staticcheck@v0.8.2 ./... && go test -race ./...

docs-openapi-spec: ## Copy the OpenAPI document (v1), with the Templr Cloud server, into the docs API reference
	cd packages/api && bun -e "import { buildOpenApiDocument } from './src/v1/openapi'; console.log(JSON.stringify({ ...buildOpenApiDocument(), servers: [{ description: 'Templr Cloud', url: 'https://app-templr.sebastianurdanegui.com' }] }, null, 2))" > ../../apps/www/content/openapi/v1.json

typecheck: ## Type-check every workspace
	bun run typecheck

lint: ## Lint and check formatting (no writes)
	bun run lint

format: ## Format all files
	bun run format

check: ## Lint, format and organize imports (writes fixes)
	bun run check

auth-generate: ## Regenerate the Better Auth Drizzle schema
	bun run auth:generate

db-generate: ## Generate a Drizzle migration from the schema
	bun run db:generate

db-migrate: ## Apply pending Drizzle migrations
	bun run db:migrate:deploy

db-studio: ## Open Drizzle Studio
	bun run db:studio

up: ## Build and start the production stack (Docker Compose)
	docker compose up -d --build

down: ## Stop the production stack
	docker compose down

logs: ## Follow the production stack logs
	docker compose logs -f

dev-up: ## Start the development stack with file sync (Docker Compose watch)
	docker compose -f docker-compose.dev.yml up --watch

dev-down: ## Stop the development stack
	docker compose -f docker-compose.dev.yml down

clean: ## Remove build outputs and caches
	rm -rf apps/*/.next apps/*/out apps/*/*.tsbuildinfo
