/**
 * Paths of the API keys page, without a locale prefix (the proxy serves it in
 * the user's locale).
 *
 * @module
 */

import { serializeApiKeysSearchParams } from './search-params';

/** The API keys of the active workspace. */
export const API_KEYS_PATH = '/api-keys';

/**
 * The API keys page at a page cursor; no cursor is the first page.
 *
 * @param cursor - The page cursor.
 */
export function apiKeysListPath(cursor?: string | null): string {
	return serializeApiKeysSearchParams(API_KEYS_PATH, { cursor: cursor ?? null });
}
