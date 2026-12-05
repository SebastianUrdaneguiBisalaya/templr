/**
 * Records audit events. Recording never fails the operation it describes:
 * the operation already happened, so a failed insert is logged and the
 * caller carries on.
 *
 * @module
 */

import { db } from '@templr/database';
import { auditEvents } from '@templr/database/schema';
import { logger } from '@templr/logging';
import { and, eq, gt } from 'drizzle-orm';
import { AUDIT_ACTIONS, AUDIT_COALESCE_WINDOW_MS, type AuditEventInput, sanitizeMetadata } from './schemas';

/** The row inserted for an event. */
export interface AuditEventRow {
	readonly action: string;
	readonly actorId: string;
	readonly actorType: 'user' | 'api_key';
	readonly metadata: Readonly<Record<string, string | number | boolean | null>>;
	readonly resourceId: string;
	readonly resourceType: string;
	readonly workspaceId: string;
}

/**
 * The row of an event, with its resource type and safe details.
 *
 * @param event - The event to record.
 */
export function toAuditRow(event: AuditEventInput): AuditEventRow {
	return {
		action: event.action,
		actorId: event.actor.id,
		actorType: event.actor.type,
		metadata: sanitizeMetadata(event.metadata),
		resourceId: event.resourceId,
		resourceType: AUDIT_ACTIONS[event.action],
		workspaceId: event.workspaceId,
	};
}

const log = logger.child({ module: 'audit' });

/** Whether the same actor recorded the same action on the same resource within {@link AUDIT_COALESCE_WINDOW_MS}. */
async function hasRecentEvent(row: AuditEventRow): Promise<boolean> {
	const since = new Date(Date.now() - AUDIT_COALESCE_WINDOW_MS);
	const [recent] = await db
		.select({ id: auditEvents.id })
		.from(auditEvents)
		.where(
			and(
				eq(auditEvents.workspaceId, row.workspaceId),
				eq(auditEvents.resourceId, row.resourceId),
				eq(auditEvents.action, row.action),
				eq(auditEvents.actorType, row.actorType),
				eq(auditEvents.actorId, row.actorId),
				gt(auditEvents.createdAt, since)
			)
		)
		.limit(1);
	return recent !== undefined;
}

/**
 * Records an event in the workspace's audit log, unless it coalesces with a
 * recent one (`coalesce`). Never throws; a failure is logged with the event
 * (without its details).
 *
 * @param event - What happened, who did it and to what.
 *
 * @example
 * ```ts
 * await recordAuditEvent({ action: 'template.published', actor: userActor(userId), metadata: { version: 3 }, resourceId: template.id, workspaceId });
 * ```
 */
export async function recordAuditEvent(event: AuditEventInput): Promise<void> {
	const row = toAuditRow(event);
	try {
		if (event.coalesce && (await hasRecentEvent(row))) return;
		await db.insert(auditEvents).values(row);
	} catch (thrown) {
		log.error({ action: row.action, err: thrown, resourceId: row.resourceId, workspaceId: row.workspaceId }, 'Failed to record the audit event');
	}
}
