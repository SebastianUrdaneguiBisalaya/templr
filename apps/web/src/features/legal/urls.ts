/**
 * Where the terms and conditions and the privacy policy live: the public site
 * (`apps/www`), or the site of whoever runs this instance.
 *
 * @module
 */

import type { Locale } from '@templr/i18n';
import { z } from 'zod';

/** The public site of Templr, used when `LEGAL_SITE_URL` is not set. */
const DEFAULT_SITE_URL = 'https://templr.sebastianurdanegui.com';

/** The URLs of the legal pages. */
export interface LegalUrls {
	readonly privacy: string;
	readonly terms: string;
}

/**
 * The URLs of the legal pages in a language.
 *
 * @param locale - The language of the pages.
 * @param siteUrl - The public URL of the site that serves them (`LEGAL_SITE_URL`); the Templr site when it is missing or invalid.
 */
export function legalUrls(locale: Locale, siteUrl: string | undefined): LegalUrls {
	const parsed = z.url().safeParse(siteUrl);
	const base = (parsed.success ? parsed.data : DEFAULT_SITE_URL).replace(/\/+$/, '');
	return { privacy: `${base}/${locale}/privacy-policy`, terms: `${base}/${locale}/terms-and-conditions` };
}
