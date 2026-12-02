/**
 * Reusable components (e.g. a header or a footer) that templates insert.
 * Every component belongs to a workspace (a Better Auth `organization`) and is
 * deleted with it.
 *
 * @module
 */

import { index, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { organization } from './auth';

/**
 * The components of every workspace. `document` holds the same TipTap JSON as
 * a template; it is validated by `@templr/components` on write and on read,
 * so the column itself is untyped JSON.
 */
export const components = pgTable(
	'components',
	{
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
	},
	/** Serves the workspace list, most recently updated first. */
	table => [index('components_workspace_id_updated_at_id_idx').on(table.workspaceId, table.updatedAt.desc(), table.id.desc())]
);
