/**
 * The audit log in the web app: read only, for owners and admins. In the
 * cloud it only shows the events within the audit retention of the workspace
 * owner's plan; without billing (self-hosted) every event. Server
 * Components read it with `auditForRequest` (`server.ts`); there are no
 * Server Actions because events cannot be changed or deleted.
 *
 * Dependencies are injected so tests run without Next.js or a database.
 *
 * @module
 */

import type { AuditEvent } from '@templr/audit';
import type * as authPackage from '@templr/auth';
import type { QuotaService } from '@templr/billing';
import type { Page } from '@templr/database/pagination';
import { pageQuerySchema } from '@templr/database/pagination';
import { z } from 'zod';
import { type PackageResult, type SessionDeps, sessionRunners } from '../actions/run';

/** The `@templr/auth` function the operations use. */
export type AuditApi = Pick<typeof authPackage, 'listWorkspaceAuditEvents'>;

/** What the operations depend on. */
export interface AuditOperationsDeps extends SessionDeps {
	/** The auth package. */
	readonly audit: AuditApi;
	/** The quotas of the instance; `null` without billing (every event is shown). */
	readonly quotas: Pick<QuotaService, 'auditRetention'> | null;
}

const listArgs = z.object({ query: pageQuerySchema.prefault({}), workspaceId: z.string() });

/** A page of the audit log, with the retention days of the plan (`null`: every event is shown). */
export interface AuditLogPage extends Page<AuditEvent> {
	readonly retentionDays: number | null;
}

/** `cursor` and `limit` of the audit log, both optional. */
export type AuditListQueryInput = z.input<typeof pageQuerySchema>;

/**
 * Creates the audit log operations.
 *
 * @param deps - The session reader, the auth package and the quotas.
 */
export function auditOperations(deps: AuditOperationsDeps) {
	const { audit, quotas } = deps;
	const { read } = sessionRunners(deps);
	return {
		/** Lists the workspace's events within the plan's retention, newest first. Owners and admins. */
		list: (workspaceId: string, query?: AuditListQueryInput) =>
			read(listArgs, { query, workspaceId }, async (userId, args): Promise<PackageResult<AuditLogPage>> => {
				const retention = quotas ? await quotas.auditRetention(args.workspaceId, { userId }) : null;
				if (retention && !retention.ok) return retention;
				const kept = retention?.data ?? null;
				const page = await audit.listWorkspaceAuditEvents(userId, args.workspaceId, args.query, { since: kept?.since });
				return page.ok ? { data: { ...page.data, retentionDays: kept?.days ?? null }, ok: true } : page;
			}),
	};
}
