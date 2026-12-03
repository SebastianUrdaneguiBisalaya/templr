/**
 * The docs content: the MDX pages of `content/docs/<locale>/`, compiled by
 * Fumadocs MDX (`createMDX` in `next.config.mjs`) and served under
 * `/<locale>/docs`.
 *
 * @module
 */

import { loader } from 'fumadocs-core/source';
import { defineDocs } from 'fumadocs-mdx/macro';
import { docsI18n } from './i18n';
import { docsIcon } from './icons';

const docs = defineDocs({
	dir: 'content/docs',
});

/** The docs pages and their page tree, per locale. */
export const source = loader({
	baseUrl: '/docs',
	i18n: docsI18n,
	icon: docsIcon,
	source: docs.toFumadocsSource(),
});

/** The SDK the docs home (`/docs`) opens. */
const DEFAULT_SDK = 'typescript';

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
