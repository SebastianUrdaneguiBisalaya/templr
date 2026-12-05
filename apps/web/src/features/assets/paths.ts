/**
 * Paths of the assets pages, without a locale prefix (the proxy serves them
 * in the user's locale).
 *
 * @module
 */

import { serializeAssetsSearchParams } from './search-params';

/** The image gallery: its folders and the images at the root. */
export const ASSETS_PATH = '/assets';

/**
 * The images of a folder.
 *
 * @param folderId - The folder.
 */
export function assetFolderPath(folderId: string): string {
	return `${ASSETS_PATH}/${folderId}`;
}

/**
 * The gallery, or a folder, at a page cursor; no cursor is the first page.
 *
 * @param cursor - The page cursor.
 * @param folderId - The folder; the root of the gallery when left out.
 */
export function assetsListPath(cursor?: string | null, folderId?: string | null): string {
	return serializeAssetsSearchParams(folderId ? assetFolderPath(folderId) : ASSETS_PATH, { cursor: cursor ?? null });
}
