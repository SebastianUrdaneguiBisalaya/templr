/**
 * Paths of the auth pages. They have no locale prefix: the proxy serves them
 * in the user's locale.
 *
 * @module
 */

/** Where a user lands once signed in. */
export const AFTER_SIGN_IN_PATH = '/dashboard';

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
