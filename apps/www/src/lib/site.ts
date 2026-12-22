/**
 * The public site of Templr (this app): its URL and name, for metadata,
 * the sitemap and robots.txt.
 *
 * @module
 */

import { z } from 'zod';

const urlSchema = z
	.url({ protocol: /^https?$/ })
	.transform(url => url.replace(/\/+$/, ''))
	.nullable()
	.catch(null);

/** The URL the site is served at (`NEXT_PUBLIC_SITE_URL`), with no trailing slash. */
export const SITE_URL = urlSchema.parse(process.env.NEXT_PUBLIC_SITE_URL ?? null) ?? 'https://templr.sebastianurdanegui.com';

/**
 * The URL of the Templr app (`NEXT_PUBLIC_APP_URL`), where people sign in and
 * sign up. `null` while there is no hosted app: the landing page then offers
 * the waitlist instead.
 */
export const APP_URL = urlSchema.parse(process.env.NEXT_PUBLIC_APP_URL ?? null);

/** The sign-in page of the Templr app, or `null` without one. */
export const SIGN_IN_URL = APP_URL && `${APP_URL}/auth/sign-in`;

/** The sign-up page of the Templr app, or `null` without one. */
export const SIGN_UP_URL = APP_URL && `${APP_URL}/auth/sign-up`;

/** The waitlist section of the landing page, shown while there is no app. */
export const WAITLIST_PATH = '/#waitlist';

/** The self-hosting guide, under the docs of a locale. */
export const SELF_HOSTING_DOCS_PATH = '/self-hosting/getting-started/introduction';

/**
 * A URL of the docs, which always carry the locale (see `proxy.ts`).
 *
 * @param locale - The language of the docs.
 * @param path - The page under the docs root, e.g. {@link SELF_HOSTING_DOCS_PATH}; the root when omitted.
 */
export function docsUrl(locale: string, path = ''): string {
	return `/${locale}/docs${path}`;
}

/** The GitHub repository of Templr. */
export const REPO_URL = 'https://github.com/SebastianUrdaneguiBisalaya/templr';

/** The website of the author of Templr. */
export const AUTHOR_URL = 'https://sebastianurdanegui.com';

/** The name of the site, in titles and link previews. */
export const SITE_NAME = 'Templr';
