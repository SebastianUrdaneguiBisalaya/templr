import { type LegalDocumentKind, LOCALES } from '@templr/i18n';
import type { Metadata } from 'next';
import { LEGAL_PATHS } from './paths';

/** The URL of a legal page in a locale, path only. */
export function legalPath(kind: LegalDocumentKind, locale: string): string {
	return `/${locale}${LEGAL_PATHS[kind]}`;
}

/** The `hreflang` alternates of a legal page, for its metadata and the sitemap. */
export function legalLanguages(kind: LegalDocumentKind): Readonly<Record<string, string>> {
	return Object.fromEntries(LOCALES.map(locale => [locale, legalPath(kind, locale)]));
}

/** The alternates of the metadata of a legal page. */
export function legalAlternates(kind: LegalDocumentKind): NonNullable<Metadata['alternates']> {
	return { languages: legalLanguages(kind) };
}
