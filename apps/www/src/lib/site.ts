/**
 * The public site of Templr (this app): its URL and name, for metadata,
 * the sitemap and robots.txt.
 *
 * @module
 */

/** The URL the site is served at, with no trailing slash. */
export const SITE_URL = 'https://templr.sebastianurdanegui.com';

/** The URL of the Templr app (Templr Cloud), where people sign in and sign up. */
export const APP_URL = 'https://app-templr.sebastianurdanegui.com';

/** The sign-in page of the Templr app. */
export const SIGN_IN_URL = `${APP_URL}/auth/sign-in`;

/** The sign-up page of the Templr app, where the calls to action lead. */
export const SIGN_UP_URL = `${APP_URL}/auth/sign-up`;

/** The docs page that compares Templr Cloud with self-hosting, under the docs of a locale. */
export const SELF_HOSTING_DOCS_PATH = '/typescript/getting-started/cloud-and-self-hosted';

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
