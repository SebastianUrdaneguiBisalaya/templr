/**
 * Reads the audit log of a workspace, newest first. Access is checked by the
 * caller (`listWorkspaceAuditEvents` in `@templr/auth`).
 *
 * @module
 */

import { db } from '@templr/database';
import { afterCursor, countOf, cursorTimestamp, type Page, type PageQuery, toPage } from '@templr/database/pagination';
import { auditEvents, components, templates } from '@templr/database/schema';
import { and, count, desc, eq, gte, inArray } from 'drizzle-orm';
import { type AuditMetadata, auditMetadataSchema } from './schemas';

/** A recorded event. */
export interface AuditEvent {
	readonly action: string;
	readonly actor: { readonly id: string; readonly type: 'user' | 'api_key' };
	readonly createdAt: Date;
	readonly id: string;
	readonly metadata: AuditMetadata;
	/** Whether the resource still exists. Only checked for templates and components, which have a page; `false` for the rest. */
	readonly resourceExists: boolean;
	readonly resourceId: string;
	readonly resourceType: string;
}

/** The resources with a page in the app, whose existence {@link readAuditEvents} checks. */
const LINKABLE_RESOURCES = ['template', 'component'] as const;

/** The ids among `ids` of templates and components of the workspace that are not deleted. */
async function existingResources(workspaceId: string, ids: { readonly component: readonly string[]; readonly template: readonly string[] }): Promise<ReadonlySet<string>> {
	const [liveTemplates, liveComponents] = await Promise.all([
		ids.template.length === 0
			? []
			: db
					.select({ id: templates.id })
					.from(templates)
					.where(and(eq(templates.workspaceId, workspaceId), inArray(templates.id, [...ids.template]))),
		ids.component.length === 0
			? []
			: db
					.select({ id: components.id })
					.from(components)
					.where(and(eq(components.workspaceId, workspaceId), inArray(components.id, [...ids.component]))),
	]);
	return new Set([...liveTemplates, ...liveComponents].map(row => row.id));
}

/** Options of {@link readAuditEvents}. */
export interface ReadAuditEventsOptions {
	/** Only events recorded at or after this time (the retention of the plan); every event when omitted. */
	readonly since?: Date;
}

/** The outcome of a read; a failed query is returned, never thrown. */
export type AuditReadResult<T> = { readonly data: T; readonly ok: true } | { readonly error: Error; readonly ok: false };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Whether a stored resource id is a UUID, the only ids the template and component tables can hold. */
function isUuid(id: string): boolean {
	return UUID_PATTERN.test(id);
}

/**
 * Lists the events of a workspace, newest first, without checking access,
 * and whether each template or component still exists.
 *
 * @param workspaceId - An authorized workspace id.
 * @param query - The parsed `cursor` and `limit`.
 * @param options - Hides events older than `since`; the total counts only the shown events.
 */
export async function readAuditEvents(workspaceId: string, query: PageQuery, options: ReadAuditEventsOptions = {}): Promise<AuditReadResult<Page<AuditEvent>>> {
	const filters = and(eq(auditEvents.workspaceId, workspaceId), options.since ? gte(auditEvents.createdAt, options.since) : undefined);
	try {
		const [rows, counted] = await Promise.all([
			db
				.select({
					action: auditEvents.action,
					actorId: auditEvents.actorId,
					actorType: auditEvents.actorType,
					createdAt: auditEvents.createdAt,
					cursorAt: cursorTimestamp(auditEvents.createdAt),
					id: auditEvents.id,
					metadata: auditEvents.metadata,
					resourceId: auditEvents.resourceId,
					resourceType: auditEvents.resourceType,
				})
				.from(auditEvents)
				.where(and(filters, query.cursor ? afterCursor(auditEvents.createdAt, auditEvents.id, query.cursor) : undefined))
				.orderBy(desc(auditEvents.createdAt), desc(auditEvents.id))
				.limit(query.limit + 1),
			db.select({ total: count() }).from(auditEvents).where(filters),
		]);
		const page = toPage(rows, query.limit, countOf(counted));
		const idsOf = (type: (typeof LINKABLE_RESOURCES)[number]) => [...new Set(page.items.filter(event => event.resourceType === type).map(event => event.resourceId))].filter(isUuid);
		const existing = await existingResources(workspaceId, { component: idsOf('component'), template: idsOf('template') });
		return {
			data: {
				...page,
				items: page.items.map(({ actorId, actorType, metadata, ...event }) => {
					const parsed = auditMetadataSchema.safeParse(metadata);
					return { ...event, actor: { id: actorId, type: actorType }, metadata: parsed.success ? parsed.data : {}, resourceExists: existing.has(event.resourceId) };
				}),
			},
			ok: true,
		};
	} catch (thrown) {
		return { error: thrown instanceof Error ? thrown : new Error('Could not read the audit log.', { cause: thrown }), ok: false };
	}
}
