/**
 * Paths of the audit page, without a locale prefix (the proxy serves it in
 * the user's locale).
 *
 * @module
 */

import { serializeAuditSearchParams } from './search-params';

/** The audit log of the active workspace. */
export const AUDIT_PATH = '/audit';

/**
 * The audit log at a page cursor; no cursor is the first page.
 *
 * @param cursor - The audit log page cursor.
 */
export function auditPath(cursor?: string | null): string {
	return serializeAuditSearchParams(AUDIT_PATH, { cursor: cursor ?? null });
}
