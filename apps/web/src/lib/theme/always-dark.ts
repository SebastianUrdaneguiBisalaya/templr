/**
 * The pages shown in dark mode whatever the user's theme: auth and legal pages.
 *
 * @module
 */

import { isLocale } from '@templr/i18n';

/** First path segments of the always-dark pages. */
const ALWAYS_DARK_SECTIONS: ReadonlySet<string> = new Set(['auth', 'privacy', 'terms']);

/**
 * Whether `pathname` is always shown in dark mode, with or without a locale
 * prefix (`/auth/sign-in`, `/es/terms`).
 *
 * @param pathname - The URL path.
 */
export function isAlwaysDarkPath(pathname: string): boolean {
	const [, first = '', second = ''] = pathname.split('/');
	return ALWAYS_DARK_SECTIONS.has(isLocale(first) ? second : first);
}
