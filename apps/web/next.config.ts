import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import type { NextConfig } from 'next';
import { z } from 'zod';

/** The monorepo root, so builds trace and bundle the workspace packages. */
const workspaceRoot = resolve(process.cwd(), '../..');

/**
 * The monorepo keeps a single `.env` at its root, but Next.js only reads the
 * ones in `apps/web`. Load it here, before any server code reads the
 * environment; variables already set keep their value. In Docker there is no
 * such file (`.dockerignore`) and the variables come from `env_file`.
 */
const rootEnvFile = resolve(workspaceRoot, '.env');
if (existsSync(rootEnvFile)) process.loadEnvFile(rootEnvFile);

/**
 * The host of the public app URL (`BETTER_AUTH_URL`), allowed to load the dev
 * resources (`/_next/*`) when it is not localhost, e.g. a tunnel that exposes
 * the dev server. Without it Next.js blocks them and the pages never hydrate.
 */
const publicUrl = z.url().safeParse(process.env.BETTER_AUTH_URL);
const allowedDevOrigins = publicUrl.success ? [new URL(publicUrl.data).hostname] : [];

const nextConfig: NextConfig = {
	allowedDevOrigins,
	/** Workspace packages export TypeScript sources. */
	transpilePackages: [
		'@templr/api',
		'@templr/assets',
		'@templr/audit',
		'@templr/auth',
		'@templr/brand-kits',
		'@templr/components',
		'@templr/database',
		'@templr/i18n',
		'@templr/logging',
		'@templr/mailing',
		'@templr/platform-templates',
		'@templr/render',
		'@templr/templates',
		'@templr/ui',
	],
	cacheComponents: true,
	experimental: {
		/**
		 * Keeps dynamic pages (everything behind `WorkspaceGate`) in the client
		 * cache for a minute, so going back to a page through the sidebar shows
		 * it at once instead of its skeleton. Server actions call `refresh()`
		 * after every mutation, which clears this cache, so the user's own
		 * changes still show immediately; changes by others may take up to a
		 * minute when returning to a page.
		 */
		staleTimes: { dynamic: 60 },
	},
	/** Self-contained server (`.next/standalone`) used by the production Docker image. */
	output: 'standalone',
	outputFileTracingRoot: workspaceRoot,
	partialPrefetching: true,
	reactCompiler: true,
	turbopack: {
		root: workspaceRoot,
		rules: {
			'*.css': {
				loaders: ['@tailwindcss/turbopack'],
				as: '*.css',
			},
		},
	},
};

export default nextConfig;
