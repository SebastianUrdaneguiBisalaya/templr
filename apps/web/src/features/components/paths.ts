/**
 * Paths of the component pages, without a locale prefix (the proxy serves
 * them in the user's locale).
 *
 * @module
 */

/** The component list. */
export const COMPONENTS_PATH = '/components';

/**
 * The editor of the component `id`.
 *
 * @param id - The component id.
 */
export function componentPath(id: string): string {
	return `${COMPONENTS_PATH}/${encodeURIComponent(id)}`;
}

/**
 * The component list at a page cursor; none is the first page.
 *
 * @param cursor - The page cursor.
 */
export function componentsListPath(cursor?: string): string {
	return cursor ? `${COMPONENTS_PATH}?${new URLSearchParams({ cursor }).toString()}` : COMPONENTS_PATH;
}
