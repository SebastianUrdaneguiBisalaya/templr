import { resolve } from 'node:path';
import type { NextConfig } from 'next';

/** The monorepo root, so Turbopack resolves the hoisted workspace dependencies. */
const workspaceRoot = resolve(process.cwd(), '../..');

const nextConfig: NextConfig = {
	/** Workspace packages export TypeScript sources. */
	transpilePackages: ['@templr/i18n'],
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
