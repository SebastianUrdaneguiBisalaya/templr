import { LOCALES } from '@templr/i18n';
import type { MetadataRoute } from 'next';
import { legalLanguages, legalPath } from '@/features/legal/metadata';
import { docsAlternates } from '@/lib/docs/metadata';
import { source } from '@/lib/docs/source';
import { SITE_URL } from '@/lib/site';

/** An absolute URL of the site. */
const absolute = (path: string) => `${SITE_URL}${path}`;

/** The absolute URL of a page in each locale, for the `hreflang` links of the sitemap. */
const absoluteLanguages = (languages: Readonly<Record<string, string>>) => Object.fromEntries(Object.entries(languages).map(([locale, path]) => [locale, absolute(path)]));

/**
 * The sitemap (`/sitemap.xml`): the landing page, the legal pages and every docs page, in each
 * locale, with the URL of each page in the other locales.
 */
export default function sitemap(): MetadataRoute.Sitemap {
	const landingLanguages = Object.fromEntries(LOCALES.map(locale => [locale, `/${locale}`]));
	const landing = LOCALES.map(locale => ({
		alternates: { languages: absoluteLanguages(landingLanguages) },
		priority: 1,
		url: absolute(`/${locale}`),
	}));
	const legal = (['terms', 'privacy'] as const).flatMap(kind =>
		LOCALES.map(locale => ({
			alternates: { languages: absoluteLanguages(legalLanguages(kind)) },
			priority: 0.4,
			url: absolute(legalPath(kind, locale)),
		}))
	);
	const docs = source.getLanguages().flatMap(({ pages }) =>
		pages.map(page => ({
			alternates: { languages: absoluteLanguages(docsAlternates(page.slugs)) },
			priority: page.type === 'docs' ? 0.8 : 0.6,
			url: absolute(page.url),
		}))
	);
	return [...landing, ...legal, ...docs];
}
