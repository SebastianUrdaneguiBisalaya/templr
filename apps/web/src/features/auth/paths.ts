/**
 * Paths of the auth pages. They have no locale prefix: the proxy serves them
 * in the user's locale.
 *
 * @module
 */

import type { OtpPurpose } from './schemas';

/** Where a user lands once signed in. */
export const AFTER_SIGN_IN_PATH = '/';

/** The auth pages without parameters. */
export const AUTH_PATHS = {
	forgotPassword: '/auth/forgot-password',
	signIn: '/auth/sign-in',
	signUp: '/auth/sign-up',
} as const;

/**
 * The page that asks for the code emailed to `email`.
 *
 * @param email - Where the code was sent.
 * @param purpose - What the code is for.
 */
export function verifyPath(email: string, purpose: OtpPurpose): string {
	return `/auth/verify?${new URLSearchParams({ email, purpose }).toString()}`;
}

/**
 * The page that resets the password with the code emailed to `email`.
 *
 * @param email - Where the code was sent.
 */
export function resetPasswordPath(email: string): string {
	return `/auth/reset-password?${new URLSearchParams({ email }).toString()}`;
}
