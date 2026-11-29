import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
	/** Workspace packages export TypeScript sources. */
	transpilePackages: ['@templr/auth', '@templr/database', '@templr/i18n', '@templr/mailing', '@templr/ui'],
	cacheComponents: true,
	partialPrefetching: true,
	reactCompiler: true,
	turbopack: {
		rules: {
			'*.css': {
				loaders: ['@tailwindcss/turbopack'],
				as: '*.css',
			},
		},
	},
};

export default nextConfig;
