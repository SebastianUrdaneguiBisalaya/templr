/**
 * Helpers of the audit log's actions.
 *
 * @module
 */

import { AUDIT_ACTIONS, type AuditAction } from '@templr/audit/events';

/**
 * Whether `action` is one the app records, so it has a translated label.
 *
 * @param action - The action of a stored event.
 */
export function isAuditAction(action: string): action is AuditAction {
	return Object.hasOwn(AUDIT_ACTIONS, action);
}
