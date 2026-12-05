/**
 * Soft delete: deleted rows stay in their table with `deleted_at` set.
 *
 * Every soft-deletable table `<name>` has a view `live_<name>` that shows only
 * the rows that are not deleted (`deleted_at IS NULL`). The view is
 * automatically updatable, so inserts and updates go through it, and an
 * `INSTEAD OF DELETE` trigger turns every `DELETE` on it into
 * `UPDATE <name> SET deleted_at = now()` (keeping `RETURNING`).
 *
 * The app schema (`@templr/database/schema`) exports these views under the
 * usual table names, so every query of the app and of Better Auth excludes
 * deleted rows, and every delete is a soft delete, without filtering by hand.
 * The tables themselves are only in `tables.ts`, the schema of drizzle-kit.
 *
 * The views and their triggers are created in SQL by the migrations, with
 * `templr_create_live_view('<name>')`. A view keeps the columns its table had
 * when it was created: a migration that adds a column to one of these tables
 * must call `SELECT templr_create_live_view('<name>');` again, and one that
 * drops or changes a column must `DROP VIEW "live_<name>";` first.
 *
 * @module
 */

import { type PgColumnBuilderBase, pgTable, timestamp } from 'drizzle-orm/pg-core';

/** The prefix of the view that shows the rows of a table that are not deleted. */
export const LIVE_VIEW_PREFIX = 'live_';

/** The tables with a `deleted_at` column and a `live_<name>` view. */
export const SOFT_DELETE_TABLES = ['apikey', 'asset_folders', 'assets', 'brand_kits', 'components', 'member', 'template_versions', 'templates', 'user'] as const;

/** The name of a soft-deletable table. */
export type SoftDeleteTable = (typeof SOFT_DELETE_TABLES)[number];

/** The `deleted_at` column: `null` while the row is live, the deletion time once deleted. */
export function deletedAtColumn() {
	return timestamp('deleted_at', { withTimezone: true });
}

/**
 * The app's handle on a soft-deletable table: a Drizzle table over its
 * `live_<name>` view, with the same columns as the table.
 *
 * @param name - The table name.
 * @param columns - The table columns, built by the same function as the table's.
 */
export function liveTable<TName extends SoftDeleteTable, TColumns extends Record<string, PgColumnBuilderBase>>(name: TName, columns: TColumns) {
	return pgTable(`${LIVE_VIEW_PREFIX}${name}` as const, columns);
}
