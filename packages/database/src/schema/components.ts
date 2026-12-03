/**
 * Reusable components (e.g. a header or a footer) that templates insert.
 * Every component belongs to a workspace (a Better Auth `organization`) and is
 * deleted with it. Components are soft-deletable: the app uses their
 * `live_components` view (`live.ts`).
 *
 * @module
 */

import { index, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { organization } from './auth';
import { deletedAtColumn } from './soft-delete';

/**
 * The columns of `components`, shared by the table and its live view (which has no `deleted_at`).
 * `document` holds the same TipTap JSON as a template; it is validated by
 * `@templr/components` on write and on read, so the column itself is untyped JSON.
 */
export const componentColumns = () => ({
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

/** The components of every workspace, deleted ones included. */
export const componentRecords = pgTable(
	'components',
	{ ...componentColumns(), deletedAt: deletedAtColumn() },
	/** Serves the workspace list, most recently updated first. */
	table => [index('components_workspace_id_updated_at_id_idx').on(table.workspaceId, table.updatedAt.desc(), table.id.desc())]
);
