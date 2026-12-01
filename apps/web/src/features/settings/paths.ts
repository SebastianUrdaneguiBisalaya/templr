/**
 * Paths of the settings page, without a locale prefix (the proxy serves it in
 * the user's locale).
 *
 * @module
 */

/** The workspace settings. */
export const SETTINGS_PATH = '/settings';

/**
 * The workspace settings with the audit log at a page cursor; no cursor is the first page.
 *
 * @param cursor - The audit log page cursor.
 */
export function settingsAuditPath(cursor?: string): string {
	return cursor ? `${SETTINGS_PATH}?${new URLSearchParams({ cursor }).toString()}#audit-log` : `${SETTINGS_PATH}#audit-log`;
}
