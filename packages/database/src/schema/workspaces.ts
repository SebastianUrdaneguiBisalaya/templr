/**
 * Workspace settings owned by Templr. Workspaces themselves are the Better
 * Auth `organization` table (`./auth`).
 *
 * @module
 */

import { sql } from 'drizzle-orm';
import { boolean, check, integer, pgTable, timestamp, uuid } from 'drizzle-orm/pg-core';
import { organization } from './auth';

/**
 * API settings of a workspace. A workspace without a row uses the defaults
 * (no rate limit).
 */
export const workspaceApiSettings = pgTable(
	'workspace_api_settings',
	{
		workspaceId: uuid('workspace_id')
			.primaryKey()
			.references(() => organization.id, { onDelete: 'cascade' }),
		/** Whether new API keys are rate limited by default. */
		rateLimitEnabled: boolean('rate_limit_enabled').default(false).notNull(),
		/** Requests allowed per window when the rate limit is enabled. */
		rateLimitMax: integer('rate_limit_max'),
		/** Length of the rate limit window, in seconds. */
		rateLimitWindowSeconds: integer('rate_limit_window_seconds'),
		updatedAt: timestamp('updated_at', { withTimezone: true })
			.defaultNow()
			.$onUpdate(() => new Date())
			.notNull(),
	},
	table => [check('workspace_api_settings_rate_limit_check', sql`not ${table.rateLimitEnabled} or (${table.rateLimitMax} > 0 and ${table.rateLimitWindowSeconds} > 0)`)]
);
