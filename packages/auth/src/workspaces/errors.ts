/**
 * Converts errors thrown by the Better Auth organization endpoints into
 * {@link AuthError}s.
 *
 * @module
 */

import { isAPIError } from 'better-auth/api';
import { type AuthErrorCode, type AuthFailure, failure } from '../errors';

/** Whatever a `catch` block received (the parameter type of `isAPIError`). */
type Thrown = Parameters<typeof isAPIError>[0];

/** The category of each HTTP status Better Auth uses. */
const CODES: Readonly<Record<number, AuthErrorCode>> = {
	400: 'validation_error',
	401: 'unauthorized',
	403: 'forbidden',
	404: 'not_found',
	429: 'rate_limited',
};

/**
 * Maps a thrown Better Auth `APIError` to its category and message, e.g.
 * "You cannot leave the organization as the only owner" (400). Anything else
 * is a `database_error` with a generic message.
 *
 * @param thrown - What the endpoint threw.
 * @param fallback - The message for unexpected errors.
 */
export function fromApiError(thrown: Thrown, fallback: string): AuthFailure {
	const cause = thrown instanceof Error ? thrown : new Error(fallback, { cause: thrown });
	if (!isAPIError(thrown)) return failure('database_error', fallback, cause);
	const code = CODES[thrown.statusCode];
	return code === undefined ? failure('database_error', fallback, cause) : failure(code, thrown.message || fallback, cause);
}
