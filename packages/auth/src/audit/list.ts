/**
 * Reading a workspace's audit log, for owners and admins.
 *
 * @module
 */

import { type AuditEvent, type ReadAuditEventsOptions, readAuditEvents } from '@templr/audit';
import type { Page, PageQuery } from '@templr/database/pagination';
import { requireWorkspaceAccess } from '../authorization/workspace-access';
import { type AuthResult, failure, success } from '../errors';

/**
 * Lists the audit events of a workspace, newest first. Requires
 * `auditLog:read` (owners and admins). There is no way to change or delete events.
 *
 * @param userId - The session user's id; never from the client.
 * @param workspaceId - The workspace.
 * @param query - The parsed `cursor` and `limit`.
 * @param options - `since` hides older events (the retention of the plan); every event when omitted.
 */
export async function listWorkspaceAuditEvents(userId: string, workspaceId: string, query: PageQuery, options: ReadAuditEventsOptions = {}): Promise<AuthResult<Page<AuditEvent>>> {
	const access = await requireWorkspaceAccess(userId, workspaceId, { auditLog: ['read'] });
	if (!access.ok) return access;

	const page = await readAuditEvents(access.data.workspaceId, query, options);
	return page.ok ? success(page.data) : failure('database_error', 'Could not read the audit log.', page.error);
}
