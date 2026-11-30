import { resolve } from 'node:path';
import type { NextConfig } from 'next';

/** The monorepo root, so builds trace and bundle the workspace packages. */
const workspaceRoot = resolve(process.cwd(), '../..');

const nextConfig: NextConfig = {
	/** Workspace packages export TypeScript sources. */
	transpilePackages: ['@templr/assets', '@templr/audit', '@templr/auth', '@templr/database', '@templr/i18n', '@templr/logging', '@templr/mailing', '@templr/ui'],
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
