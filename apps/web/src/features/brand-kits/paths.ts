/**
 * Paths of the brand kit pages, without a locale prefix (the proxy serves
 * them in the user's locale).
 *
 * @module
 */

/** The brand kit list. */
export const BRAND_KITS_PATH = '/brand-kits';

/**
 * The settings page of the brand kit `id`.
 *
 * @param id - The brand kit id.
 */
export function brandKitPath(id: string): string {
	return `${BRAND_KITS_PATH}/${encodeURIComponent(id)}`;
}
