/**
 * The audit log in the web app: read only, for owners and admins. Server
 * Components read it with `auditForRequest` (`server.ts`); there are no
 * Server Actions because events cannot be changed or deleted.
 *
 * Dependencies are injected so tests run without Next.js or a database.
 *
 * @module
 */

import type * as authPackage from '@templr/auth';
import { pageQuerySchema } from '@templr/database/pagination';
import { z } from 'zod';
import { type SessionDeps, sessionRunners } from '../actions/run';

/** The `@templr/auth` function the operations use. */
export type AuditApi = Pick<typeof authPackage, 'listWorkspaceAuditEvents'>;

/** What the operations depend on. */
export interface AuditOperationsDeps extends SessionDeps {
	/** The auth package. */
	readonly audit: AuditApi;
}

const listArgs = z.object({ query: pageQuerySchema.prefault({}), workspaceId: z.string() });

/** `cursor` and `limit` of the audit log, both optional. */
export type AuditListQueryInput = z.input<typeof pageQuerySchema>;

/**
 * Creates the audit log operations.
 *
 * @param deps - The session reader and the auth package.
 */
export function auditOperations(deps: AuditOperationsDeps) {
	const { read } = sessionRunners(deps);
	return {
		/** Lists the workspace's events, newest first. Owners and admins. */
		list: (workspaceId: string, query?: AuditListQueryInput) => read(listArgs, { query, workspaceId }, (userId, args) => deps.audit.listWorkspaceAuditEvents(userId, args.workspaceId, args.query)),
	};
}
