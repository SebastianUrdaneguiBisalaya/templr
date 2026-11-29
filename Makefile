.DEFAULT_GOAL := help
.PHONY: help install dev-web build test typecheck lint format check auth-generate db-generate db-migrate db-studio clean

help: ## List available targets
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*## "} {printf "  \033[36m%-14s\033[0m %s\n", $$1, $$2}'

install: ## Install all workspace dependencies
	bun install

dev-web: ## Run the web app (Next dev server, :3000)
	bun run dev:web

build: ## Build every workspace
	bun run build

test: ## Run all tests (bun test)
	bun run test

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
	bun run db:migrate

db-studio: ## Open Drizzle Studio
	bun run db:studio

clean: ## Remove build outputs and caches
	rm -rf apps/*/.next apps/*/out apps/*/*.tsbuildinfo
