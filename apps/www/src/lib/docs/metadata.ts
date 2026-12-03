/**
 * The metadata of the docs pages: canonical URL, the URL of the page in each
 * locale (`hreflang`), and the link previews (Open Graph, X).
 *
 * @module
 */

import { DEFAULT_LOCALE, LOCALES, type Locale } from '@templr/i18n';
import type { InferPageType } from 'fumadocs-core/source';
import type { Metadata } from 'next';
import { SITE_NAME } from '../site';
import { source } from './source';

/** A docs page: an MDX page or an API reference page. */
type DocsPage = InferPageType<typeof source>;

/** The description of the pages without one, such as API operations the OpenAPI document does not describe. */
const FALLBACK_DESCRIPTION: Readonly<Record<Locale, string>> = {
	en: 'Templr developer docs: the REST API and the TypeScript, Python and Go SDKs.',
	es: 'Docs para desarrolladores de Templr: la API REST y los SDKs de TypeScript, Python y Go.',
};

/** The Open Graph locale of each docs locale. */
const OPEN_GRAPH_LOCALES: Readonly<Record<Locale, string>> = { en: 'en_US', es: 'es_ES' };

/**
 * The URL of a docs page in each locale that has it, and `x-default` (the
 * default locale) for the others, for `hreflang` links and the sitemap.
 *
 * @param slugs - The slugs of the page.
 */
export function docsAlternates(slugs: readonly string[]): Record<string, string> {
	const urls = Object.fromEntries(
		LOCALES.flatMap(locale => {
			const page = source.getPage([...slugs], locale);
			return page ? [[locale, page.url]] : [];
		})
	);
	const fallback = urls[DEFAULT_LOCALE];
	return fallback ? { ...urls, 'x-default': fallback } : urls;
}

/**
 * The metadata of a docs page in a locale.
 *
 * @param page - The docs page.
 * @param locale - The locale of the page.
 */
export function docsPageMetadata(page: DocsPage, locale: Locale): Metadata {
	const description = page.data.description || FALLBACK_DESCRIPTION[locale];
	return {
		alternates: { canonical: page.url, languages: docsAlternates(page.slugs) },
		description,
		openGraph: {
			description,
			locale: OPEN_GRAPH_LOCALES[locale],
			siteName: SITE_NAME,
			title: page.data.title,
			type: 'article',
			url: page.url,
		},
		title: page.data.title,
		twitter: { card: 'summary', description, title: page.data.title },
	};
}
