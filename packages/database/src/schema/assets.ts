/**
 * Images uploaded for templates, and the folders that group them. The files
 * live in the instance's S3-compatible bucket; `assets` records which
 * workspace owns each object.
 * Rows are deleted with their workspace (the objects are not). Assets are
 * soft-deletable: the app uses their `live_assets` view (`live.ts`).
 *
 * @module
 */

import { sql } from 'drizzle-orm';
import { index, integer, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { organization } from './auth';
import { deletedAtColumn } from './soft-delete';

/** The columns of `asset_folders`, shared by the table and its live view (which has no `deleted_at`). */
export const assetFolderColumns = () => ({
	id: uuid('id').defaultRandom().primaryKey(),
	workspaceId: uuid('workspace_id')
		.notNull()
		.references(() => organization.id, { onDelete: 'cascade' }),
	/** The folder's name, unique in its workspace (ignoring case) among the folders that are not deleted. */
	name: text('name').notNull(),
	createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
	updatedAt: timestamp('updated_at', { withTimezone: true })
		.defaultNow()
		.$onUpdate(() => new Date())
		.notNull(),
});

/**
 * The folders that group the images of a workspace, one level deep, deleted
 * ones included. Folders are soft-deletable: the app uses their
 * `live_asset_folders` view (`live.ts`).
 */
export const assetFolderRecords = pgTable('asset_folders', { ...assetFolderColumns(), deletedAt: deletedAtColumn() }, table => [
	/** Two live folders of a workspace cannot share a name, whatever its case. */
	uniqueIndex('asset_folders_workspace_id_name_idx').on(table.workspaceId, sql`lower(${table.name})`).where(sql`${table.deletedAt} IS NULL`),
]);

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
	/** The folder the image is in; `null` at the root of the gallery. */
	folderId: uuid('folder_id').references(() => assetFolderRecords.id, { onDelete: 'set null' }),
	/** What the image shows, used as its alt text; `null` until someone describes it. */
	description: text('description'),
	/** The image's size in pixels, read by the server from the image itself; `null` when it is not known (images confirmed before it was read). */
	width: integer('width'),
	height: integer('height'),
	/** The object key of the small WebP preview of the image; `null` until the upload is confirmed, and for images confirmed before previews existed. */
	previewKey: text('preview_key'),
	contentType: text('content_type').notNull(),
	/** The size in bytes: the declared size while `pending`, the stored size once `ready`. */
	sizeBytes: integer('size_bytes').notNull(),
	status: text('status', { enum: ASSET_STATUSES }).notNull().default('pending'),
	createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

/** The assets of every workspace, deleted ones included. */
export const assetRecords = pgTable('assets', { ...assetColumns(), deletedAt: deletedAtColumn() }, table => [
	/** Serves the workspace list, newest first. */
	index('assets_workspace_id_created_at_id_idx').on(table.workspaceId, table.createdAt.desc(), table.id.desc()),
	/** Serves the list of a folder, newest first. */
	index('assets_folder_id_created_at_id_idx').on(table.folderId, table.createdAt.desc(), table.id.desc()),
]);
