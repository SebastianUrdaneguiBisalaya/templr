/**
 * Who may use the write tools, and who their changes are recorded as.
 *
 * @module
 */

import { type AuditActor, apiKeyActor, userActor } from '@templr/audit/events';
import type { McpAccess } from '@templr/auth';
import type { ReadResult } from './reader';

/** The message for a member whose role only reads. */
export const VIEWER_MESSAGE = 'Your role in this workspace is viewer, so you can only read. Ask an owner or admin of the workspace for the editor role.';

/** The message for a credential approved or created only to read. */
export const READ_ONLY_MESSAGE = 'This connection is read only. Connect Templr again allowing write access, or use an API key with the write scope.';

/**
 * Checks the caller may write and returns who to record the change as: the API
 * key, or the user who approved the OAuth client.
 *
 * @param access - The authenticated caller.
 * @returns The audit actor, or `forbidden` with what the user can do about it.
 */
export function writerActor(access: McpAccess): ReadResult<AuditActor> {
	const actor = access.keyId !== null ? apiKeyActor(access.keyId) : access.userId !== null ? userActor(access.userId) : null;
	if (access.access === 'write' && actor !== null) return { data: actor, ok: true };
	const viewer = access.roles?.every(role => role === 'viewer') === true;
	return { error: { code: 'forbidden', message: viewer ? VIEWER_MESSAGE : READ_ONLY_MESSAGE }, ok: false };
}
