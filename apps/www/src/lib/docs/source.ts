/**
 * The docs content, served under `/<locale>/docs`: the MDX pages of
 * `content/docs/<locale>/`, compiled by Fumadocs MDX (`createMDX` in
 * `next.config.mjs`), and the API reference generated from the OpenAPI document.
 *
 * @module
 */

import { loader } from 'fumadocs-core/source';
import { defineDocs } from 'fumadocs-mdx/macro';
import type { ApiVersionLink } from './api-version-select';
import { docsI18n } from './i18n';
import { docsIcon } from './icons';
import { API_REFERENCE_DIR, API_VERSIONS, apiReferenceSource, openapiLoaderPlugin } from './openapi';

const docs = defineDocs({
	dir: 'content/docs',
});

/** The SDK folders of `content/docs/<locale>/`, each with its own API reference. */
const SDKS = ['typescript', 'python', 'go'] as const;

/** The docs pages and their page tree, per locale. */
export const source = loader({
	baseUrl: '/docs',
	i18n: docsI18n,
	icon: docsIcon,
	// Shows the HTTP method of each API reference page in the sidebar.
	plugins: [openapiLoaderPlugin()],
	source: {
		docs: docs.toFumadocsSource(),
		openapi: await apiReferenceSource(SDKS),
	},
});

/** The SDK the docs home (`/docs`) opens. */
const DEFAULT_SDK: (typeof SDKS)[number] = 'typescript';

/**
 * Where a docs URL without a page goes: the docs home and each SDK folder
 * (`/docs`, `/docs/go`) open the introduction of the SDK, so the sidebar always
 * shows the SDK selector. `undefined` for any other URL.
 *
 * @param slug - The slug of the URL.
 * @param locale - The locale of the docs.
 */
export function sectionHome(slug: readonly string[] | undefined, locale: string): string | undefined {
	if (slug && slug.length > 1) return undefined;
	const sdk = slug?.[0] ?? DEFAULT_SDK;
	return source.getPage([sdk, 'getting-started', 'introduction'], locale)?.url;
}

/**
 * The versions of an API reference page, for its version select: each one
 * opens the same operation in that version, or the first page of the version
 * when the operation does not exist there.
 *
 * @param slugs - The slugs of the page: `<sdk>/api-reference/<version>/...`.
 * @param locale - The locale of the docs.
 */
export function apiVersionLinks(slugs: readonly string[], locale: string): readonly ApiVersionLink[] {
	const [sdk = DEFAULT_SDK, , , ...rest] = slugs;
	return API_VERSIONS.flatMap(version => {
		const page =
			source.getPage([sdk, API_REFERENCE_DIR, version, ...rest], locale) ??
			source.getPages(locale).find(({ slugs: [pageSdk, dir, pageVersion] }) => pageSdk === sdk && dir === API_REFERENCE_DIR && pageVersion === version);
		return page ? [{ url: page.url, version }] : [];
	});
}
