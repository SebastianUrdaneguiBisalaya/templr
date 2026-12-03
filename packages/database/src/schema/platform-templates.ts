/**
 * Platform templates: the emails Templr sends on its own behalf (sign-in
 * codes, invitations, receipts…), designed with Templr itself and inserted
 * manually. They belong to no workspace. Without the row of a key, the email
 * of that key falls back to plain text.
 *
 * @module
 */

import { index, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

/** The groups of platform templates. */
export const PLATFORM_TEMPLATE_CATEGORIES = ['auth', 'billing'] as const;

/** One row per platform email, found by its `key`. */
export const platformTemplates = pgTable(
	'platform_templates',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		/** The stable identifier the code looks the template up by, e.g. `auth.welcome`. */
		key: text('key').notNull().unique(),
		category: text('category', { enum: PLATFORM_TEMPLATE_CATEGORIES }).notNull(),
		/** The subject line; may contain `{{variable}}` placeholders. */
		subject: text('subject').notNull(),
		/** The TipTap JSON of `@react-email/editor`, like workspace templates. Validated by `@templr/platform-templates` on read. */
		document: jsonb('document').notNull(),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
		updatedAt: timestamp('updated_at', { withTimezone: true })
			.defaultNow()
			.notNull()
			.$onUpdate(() => new Date()),
	},
	table => [index('platform_templates_category_idx').on(table.category)]
);
