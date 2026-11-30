/**
 * Images uploaded for templates. The files live in the instance's
 * S3-compatible bucket; this table records which workspace owns each object.
 * Rows are deleted with their workspace (the objects are not).
 *
 * @module
 */

import { index, integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { organization } from './auth';

/**
 * - `pending`: an upload URL was issued; the file may not be in the bucket yet.
 * - `ready`: the upload was confirmed; the file is in the bucket and public.
 */
export const ASSET_STATUSES = ['pending', 'ready'] as const;

/** The assets of every workspace. */
export const assets = pgTable(
	'assets',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		workspaceId: uuid('workspace_id')
			.notNull()
			.references(() => organization.id, { onDelete: 'cascade' }),
		/** The object key in the bucket, `<workspaceId>/<uuid>.<ext>`. */
		key: text('key').notNull().unique(),
		contentType: text('content_type').notNull(),
		/** The size in bytes: the declared size while `pending`, the stored size once `ready`. */
		sizeBytes: integer('size_bytes').notNull(),
		status: text('status', { enum: ASSET_STATUSES }).notNull().default('pending'),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
	},
	/** Serves the workspace list, newest first. */
	table => [index('assets_workspace_id_created_at_id_idx').on(table.workspaceId, table.createdAt.desc(), table.id.desc())]
);
