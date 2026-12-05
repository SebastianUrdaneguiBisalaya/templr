/**
 * The brand kits of each workspace: the colors, fonts, identity, legal links
 * and voice its emails follow. Every brand kit belongs to a workspace (a
 * Better Auth `organization`) and is deleted with it. Brand kits are
 * soft-deletable: the app uses their `live_brand_kits` view (`live.ts`).
 *
 * @module
 */

import { sql } from 'drizzle-orm';
import { boolean, index, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { organization } from './auth';
import { deletedAtColumn } from './soft-delete';

/**
 * The columns of `brand_kits`, shared by the table and its live view (which has no `deleted_at`).
 * `settings` holds the tokens, identity, legal links and voice; it is validated
 * by `@templr/brand-kits` on write and on read, so the column itself is untyped JSON.
 */
export const brandKitColumns = () => ({
	id: uuid('id').defaultRandom().primaryKey(),
	workspaceId: uuid('workspace_id')
		.notNull()
		.references(() => organization.id, { onDelete: 'cascade' }),
	name: text('name').notNull(),
	/** Whether this is the workspace's default brand kit; at most one live brand kit of a workspace is. */
	isDefault: boolean('is_default').notNull().default(false),
	settings: jsonb('settings').notNull(),
	createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
	updatedAt: timestamp('updated_at', { withTimezone: true })
		.defaultNow()
		.$onUpdate(() => new Date())
		.notNull(),
});

/** The brand kits of every workspace, deleted ones included. */
export const brandKitRecords = pgTable('brand_kits', { ...brandKitColumns(), deletedAt: deletedAtColumn() }, table => [
	/** Serves the workspace list. */
	index('brand_kits_workspace_id_idx').on(table.workspaceId),
	/** A workspace has at most one live default brand kit. */
	uniqueIndex('brand_kits_workspace_id_default_idx').on(table.workspaceId).where(sql`${table.isDefault} AND ${table.deletedAt} IS NULL`),
]);
