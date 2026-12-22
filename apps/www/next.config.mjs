// @ts-check
// Fumadocs MDX is ESM only, so the config is an `.mjs` file (see the Fumadocs manual installation).
import { resolve } from 'node:path';
import { withConsentManifest } from 'c15t/next/build';
import { createMDX } from 'fumadocs-mdx/next';

/** The monorepo root, so Turbopack resolves the hoisted workspace dependencies. */
const workspaceRoot = resolve(process.cwd(), '../..');

/** @type {import('next').NextConfig} */
const nextConfig = {
	/** Workspace packages export TypeScript sources. */
	transpilePackages: ['@templr/i18n', '@templr/ui', '@templr/waitlist'],
	reactCompiler: true,
	/** Traces files from the monorepo root, like `turbopack.root`. */
	outputFileTracingRoot: workspaceRoot,
	/**
	 * The OpenAPI documents, read from disk by `src/lib/docs/openapi.ts`. Next.js cannot
	 * detect them, and without them the docs routes that are not prerendered return a 500.
	 */
	outputFileTracingIncludes: {
		'/**': ['./content/openapi/**/*'],
	},
	images: {
		/** The images of the emails made with Templr, shown in the hero mockup. */
		remotePatterns: [{ protocol: 'https', hostname: 'templr-405714066745-us-east-1-an.s3.us-east-1.amazonaws.com', pathname: '/**' }],
	},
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

/** Compiles the MDX docs in `content/docs`, read by `src/lib/docs/source.ts`. */
const withMDX = createMDX();

/** Lets `ConsentRoot` find `c15t.config.ts`; with `local()` it downloads nothing. */
export default withConsentManifest(withMDX(nextConfig));
