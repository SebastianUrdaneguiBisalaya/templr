/**
 * Paths of the members page, without a locale prefix (the proxy serves it in
 * the user's locale).
 *
 * @module
 */

import { serializeMembersSearchParams } from './search-params';

/** The members of the active workspace. */
export const MEMBERS_PATH = '/members';

/**
 * The members page at a page cursor of the members list; no cursor is the first page.
 *
 * @param cursor - The page cursor.
 */
export function membersListPath(cursor?: string | null): string {
	return serializeMembersSearchParams(MEMBERS_PATH, { cursor: cursor ?? null });
}
