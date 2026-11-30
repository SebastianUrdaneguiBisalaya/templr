/**
 * The audit log: who did what in each workspace. Rows are only ever
 * inserted; the app has no way to change or delete them. They are deleted
 * with their workspace.
 *
 * @module
 */

import { index, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { organization } from './auth';

/** Who acted: a member signed in to the app, or an API key. */
export const AUDIT_ACTOR_TYPES = ['user', 'api_key'] as const;

/** The audit events of every workspace. */
export const auditEvents = pgTable(
	'audit_events',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		workspaceId: uuid('workspace_id')
			.notNull()
			.references(() => organization.id, { onDelete: 'cascade' }),
		actorType: text('actor_type', { enum: AUDIT_ACTOR_TYPES }).notNull(),
		/** The user id or the API key id. Kept when the user or key is deleted. */
		actorId: text('actor_id').notNull(),
		/** What happened, e.g. `template.published`. */
		action: text('action').notNull(),
		/** What it happened to, e.g. `template`. */
		resourceType: text('resource_type').notNull(),
		resourceId: text('resource_id').notNull(),
		/** Non-secret details, e.g. a template name or a new role. Validated by `@templr/audit`. */
		metadata: jsonb('metadata').notNull().default({}),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
	},
	/** Serves the workspace log, newest first. */
	table => [index('audit_events_workspace_id_created_at_id_idx').on(table.workspaceId, table.createdAt.desc(), table.id.desc())]
);
