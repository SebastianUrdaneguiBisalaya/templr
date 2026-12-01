/**
 * Paths of the auth pages. They have no locale prefix: the proxy serves them
 * in the user's locale.
 *
 * @module
 */

import { isLocale } from '@templr/i18n';

/** Where a user lands once signed in. */
export const AFTER_SIGN_IN_PATH = '/';

/** The auth pages without parameters. */
export const AUTH_PATHS = {
	signIn: '/auth/sign-in',
	signUp: '/auth/sign-up',
} as const;

/**
 * The page that asks for the code emailed to `email`.
 *
 * @param email - Where the code was sent.
 * @param name - The name typed on sign-up, given to the account if the code creates it.
 */
export function verifyPath(email: string, name?: string): string {
	const params = new URLSearchParams({ email });
	if (name) params.set('name', name);
	return `/auth/verify?${params.toString()}`;
}

/**
 * Whether `pathname` is an auth page, with or without a locale prefix
 * (`/auth/sign-in`, `/es/auth/sign-in`).
 *
 * @param pathname - The URL path.
 */
export function isAuthPath(pathname: string): boolean {
	const [, first = '', second = ''] = pathname.split('/');
	const section = isLocale(first) ? second : first;
	return section === 'auth';
}
