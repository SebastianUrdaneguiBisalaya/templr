/**
 * Email templates. Every template belongs to a workspace (a Better Auth
 * `organization`) and is deleted with it. Templates are soft-deletable: the
 * app uses their `live_templates` view (`live.ts`).
 *
 * @module
 */

import { index, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { organization } from './auth';
import { deletedAtColumn } from './soft-delete';

/**
 * The columns of `templates`, shared by the table and its live view (which has no `deleted_at`).
 * `document` holds the TipTap JSON produced by `@react-email/editor`; it is
 * validated by `@templr/templates` on write and on read, so the column itself
 * is untyped JSON.
 */
export const templateColumns = () => ({
	id: uuid('id').defaultRandom().primaryKey(),
	workspaceId: uuid('workspace_id')
		.notNull()
		.references(() => organization.id, { onDelete: 'cascade' }),
	name: text('name').notNull(),
	document: jsonb('document').notNull(),
	createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
	updatedAt: timestamp('updated_at', { withTimezone: true })
		.defaultNow()
		.$onUpdate(() => new Date())
		.notNull(),
});

/** The templates of every workspace, deleted ones included. */
export const templateRecords = pgTable(
	'templates',
	{ ...templateColumns(), deletedAt: deletedAtColumn() },
	/** Serves the workspace list, most recently updated first. */
	table => [index('templates_workspace_id_updated_at_id_idx').on(table.workspaceId, table.updatedAt.desc(), table.id.desc())]
);
