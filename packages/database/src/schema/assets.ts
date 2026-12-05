/**
 * Images uploaded for templates. The files live in the instance's
 * S3-compatible bucket; this table records which workspace owns each object.
 * Rows are deleted with their workspace (the objects are not). Assets are
 * soft-deletable: the app uses their `live_assets` view (`live.ts`).
 *
 * @module
 */

import { index, integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { organization } from './auth';
import { deletedAtColumn } from './soft-delete';

/**
 * - `pending`: an upload URL was issued; the file may not be in the bucket yet.
 * - `ready`: the upload was confirmed; the file is in the bucket and public.
 */
export const ASSET_STATUSES = ['pending', 'ready'] as const;

/** The columns of `assets`, shared by the table and its live view (which has no `deleted_at`). */
export const assetColumns = () => ({
	id: uuid('id').defaultRandom().primaryKey(),
	workspaceId: uuid('workspace_id')
		.notNull()
		.references(() => organization.id, { onDelete: 'cascade' }),
	/** The object key in the bucket, `<workspaceId>/<uuid>.<ext>`. */
	key: text('key').notNull().unique(),
	/** The uploaded file's name, e.g. `logo.png`; `null` for images uploaded before it was recorded or without one. */
	name: text('name'),
	contentType: text('content_type').notNull(),
	/** The size in bytes: the declared size while `pending`, the stored size once `ready`. */
	sizeBytes: integer('size_bytes').notNull(),
	status: text('status', { enum: ASSET_STATUSES }).notNull().default('pending'),
	createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

/** The assets of every workspace, deleted ones included. */
export const assetRecords = pgTable(
	'assets',
	{ ...assetColumns(), deletedAt: deletedAtColumn() },
	/** Serves the workspace list, newest first. */
	table => [index('assets_workspace_id_created_at_id_idx').on(table.workspaceId, table.createdAt.desc(), table.id.desc())]
);
