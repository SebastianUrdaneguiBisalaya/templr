/**
 * How API keys travel in requests. Pure functions: no database or auth access.
 *
 * @module
 */

/** The header that carries an API key. `Authorization: Bearer <key>` is accepted too. */
export const API_KEY_HEADER = 'x-api-key';

/** The prefix of every generated key, so leaked keys are easy to recognize. */
export const API_KEY_PREFIX = 'templr_';

const BEARER = /^Bearer\s+(\S+)$/i;

/**
 * Reads the API key of a request from `x-api-key` or `Authorization: Bearer`.
 *
 * @param headers - The request headers.
 * @returns The key, or `null` when the request carries none.
 */
export function readApiKey(headers: Headers): string | null {
	const header = headers.get(API_KEY_HEADER)?.trim();
	if (header) return header;
	const bearer = BEARER.exec(headers.get('authorization')?.trim() ?? '');
	return bearer?.[1] ?? null;
}
