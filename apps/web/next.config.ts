import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import type { NextConfig } from 'next';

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

const nextConfig: NextConfig = {
	/** Workspace packages export TypeScript sources. */
	transpilePackages: [
		'@templr/api',
		'@templr/assets',
		'@templr/audit',
		'@templr/auth',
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
