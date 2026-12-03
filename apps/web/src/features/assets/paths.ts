/**
 * Paths of the assets pages, without a locale prefix (the proxy serves them
 * in the user's locale).
 *
 * @module
 */

import { serializeAssetsSearchParams } from './search-params';

/** The image gallery. */
export const ASSETS_PATH = '/assets';

/**
 * The image gallery at a page cursor; no cursor is the first page.
 *
 * @param cursor - The page cursor.
 */
export function assetsListPath(cursor?: string | null): string {
	return serializeAssetsSearchParams(ASSETS_PATH, { cursor: cursor ?? null });
}
