/**
 * Turns the errors returned by the Better Auth client into translated messages.
 *
 * @module
 */

import type { Translator } from '@templr/i18n';

/** The error shape returned by the Better Auth client (`{ data, error }`). */
export interface AuthClientError {
	readonly code?: string | undefined;
	readonly status: number;
}

/** Better Auth error code that means the email is not verified yet. */
export const EMAIL_NOT_VERIFIED = 'EMAIL_NOT_VERIFIED';

const MESSAGES = {
	INVALID_EMAIL_OR_PASSWORD: 'auth.errors.invalidCredentials',
	INVALID_OTP: 'auth.errors.codeInvalid',
	OTP_EXPIRED: 'auth.errors.codeExpired',
	PASSWORD_TOO_LONG: 'auth.errors.passwordTooLong',
	PASSWORD_TOO_SHORT: 'auth.errors.passwordTooShort',
	TOO_MANY_ATTEMPTS: 'auth.errors.tooManyAttempts',
	USER_ALREADY_EXISTS: 'auth.errors.userExists',
	USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'auth.errors.userExists',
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
