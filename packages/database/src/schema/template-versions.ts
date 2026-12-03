/**
 * Published template versions: immutable snapshots of a template's draft.
 * They are soft-deleted with their template; the app uses their
 * `live_template_versions` view (`live.ts`).
 *
 * @module
 */

import { index, integer, jsonb, pgTable, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core';
import { organization } from './auth';
import { deletedAtColumn } from './soft-delete';
import { templateRecords } from './templates';

/**
 * The columns of `template_versions`, shared by the table and its live view (which has no `deleted_at`).
 * Rows are only inserted, never updated (except to delete them); `version`
 * counts from 1 per template. `workspaceId` repeats the template's workspace
 * so every query can filter by it.
 */
export const templateVersionColumns = () => ({
	id: uuid('id').defaultRandom().primaryKey(),
	templateId: uuid('template_id')
		.notNull()
		.references(() => templateRecords.id, { onDelete: 'cascade' }),
	workspaceId: uuid('workspace_id')
		.notNull()
		.references(() => organization.id, { onDelete: 'cascade' }),
	version: integer('version').notNull(),
	/** The template name when it was published. */
	name: text('name').notNull(),
	/** The draft document when it was published; validated by `@templr/templates`. */
	document: jsonb('document').notNull(),
	publishedAt: timestamp('published_at', { withTimezone: true }).defaultNow().notNull(),
});

/** Every published version of every template, deleted ones included. */
export const templateVersionRecords = pgTable('template_versions', { ...templateVersionColumns(), deletedAt: deletedAtColumn() }, table => [
	/** One row per version number; also serves the version list and the latest version lookup. */
	unique('template_versions_template_id_version_unique').on(table.templateId, table.version),
	/** Serves the list of published templates of a workspace. */
	index('template_versions_workspace_id_template_id_idx').on(table.workspaceId, table.templateId),
]);
