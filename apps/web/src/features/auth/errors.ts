/**
 * Turns the errors returned by the Better Auth client, and the OAuth errors it
 * adds to the sign-in URL, into translated messages.
 *
 * @module
 */

import { ACCOUNT_NOT_LINKED_ERROR, GOOGLE_ACCOUNT_ERROR } from '@templr/auth/sign-in-methods';
import type { Translator } from '@templr/i18n';

/** The error shape returned by the Better Auth client (`{ data, error }`). */
export interface AuthClientError {
	readonly code?: string | undefined;
	readonly status: number;
}

const MESSAGES = {
	[GOOGLE_ACCOUNT_ERROR]: 'auth.errors.useGoogle',
	INVALID_OTP: 'auth.errors.codeInvalid',
	OTP_EXPIRED: 'auth.errors.codeExpired',
	TOO_MANY_ATTEMPTS: 'auth.errors.tooManyAttempts',
} as const;

function isKnownCode(code: string): code is keyof typeof MESSAGES {
	return Object.hasOwn(MESSAGES, code);
}

/**
 * The translated message for an auth client error. Rate-limited requests and
 * unknown codes get a generic message, so server details never reach the UI.
 *
 * @param error - The error returned by the client.
 * @param t - The translator of the current locale.
 */
export function authErrorMessage(error: AuthClientError, t: Translator): string {
	if (error.status === 429) return t('auth.errors.tooManyRequests');
	if (error.code && isKnownCode(error.code)) return t(MESSAGES[error.code]);
	return t('auth.errors.generic');
}

/**
 * The translated message for the `error` Better Auth adds to the sign-in URL
 * when Google sign-in fails.
 *
 * @param error - The `error` search param.
 * @param t - The translator of the current locale.
 */
export function oauthErrorMessage(error: string, t: Translator): string {
	return error === ACCOUNT_NOT_LINKED_ERROR ? t('auth.errors.useEmailCode') : t('auth.errors.googleFailed');
}
