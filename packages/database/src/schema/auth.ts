/**
 * The tables of Better Auth. `user`, `apikey` and `member` are soft-deletable:
 * the app and Better Auth use their `live_*` views (`live.ts`), not the
 * tables exported here as `*Records`.
 *
 * @module
 */

import { sql } from 'drizzle-orm';
import { bigint, boolean, index, integer, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { deletedAtColumn } from './soft-delete';

/** The columns of `user`, shared by the table and its live view (which has no `deleted_at`). */
export const userColumns = () => ({
	id: uuid('id').default(sql`pg_catalog.gen_random_uuid()`).primaryKey(),
	name: text('name').notNull(),
	/** Unique among the users that are not deleted: a deleted user's email can sign up again. */
	email: text('email').notNull(),
	emailVerified: boolean('email_verified').default(false).notNull(),
	image: text('image'),
	createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
	updatedAt: timestamp('updated_at', { withTimezone: true })
		.defaultNow()
		.$onUpdate(() => /* @__PURE__ */ new Date())
		.notNull(),
});

/** Every user, deleted ones included. */
export const userRecords = pgTable('user', { ...userColumns(), deletedAt: deletedAtColumn() }, table => [uniqueIndex('user_email_unique').on(table.email).where(sql`${table.deletedAt} is null`)]);

export const session = pgTable(
	'session',
	{
		id: uuid('id').default(sql`pg_catalog.gen_random_uuid()`).primaryKey(),
		expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
		token: text('token').notNull().unique(),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
		updatedAt: timestamp('updated_at', { withTimezone: true })
			.$onUpdate(() => /* @__PURE__ */ new Date())
			.notNull(),
		ipAddress: text('ip_address'),
		userAgent: text('user_agent'),
		userId: uuid('user_id')
			.notNull()
			.references(() => userRecords.id, { onDelete: 'cascade' }),
		activeOrganizationId: uuid('active_organization_id'),
	},
	table => [index('session_userId_idx').on(table.userId)]
);

export const account = pgTable(
	'account',
	{
		id: uuid('id').default(sql`pg_catalog.gen_random_uuid()`).primaryKey(),
		accountId: text('account_id').notNull(),
		providerId: text('provider_id').notNull(),
		userId: uuid('user_id')
			.notNull()
			.references(() => userRecords.id, { onDelete: 'cascade' }),
		accessToken: text('access_token'),
		refreshToken: text('refresh_token'),
		idToken: text('id_token'),
		accessTokenExpiresAt: timestamp('access_token_expires_at', { withTimezone: true }),
		refreshTokenExpiresAt: timestamp('refresh_token_expires_at', { withTimezone: true }),
		scope: text('scope'),
		password: text('password'),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
		updatedAt: timestamp('updated_at', { withTimezone: true })
			.$onUpdate(() => /* @__PURE__ */ new Date())
			.notNull(),
	},
	table => [index('account_userId_idx').on(table.userId)]
);

export const verification = pgTable(
	'verification',
	{
		id: uuid('id').default(sql`pg_catalog.gen_random_uuid()`).primaryKey(),
		identifier: text('identifier').notNull(),
		value: text('value').notNull(),
		expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
		updatedAt: timestamp('updated_at', { withTimezone: true })
			.defaultNow()
			.$onUpdate(() => /* @__PURE__ */ new Date())
			.notNull(),
	},
	table => [index('verification_identifier_idx').on(table.identifier)]
);

/** The columns of `apikey`, shared by the table and its live view (which has no `deleted_at`). */
export const apikeyColumns = () => ({
	id: uuid('id').default(sql`pg_catalog.gen_random_uuid()`).primaryKey(),
	configId: text('config_id').default('default').notNull(),
	name: text('name'),
	start: text('start'),
	referenceId: text('reference_id').notNull(),
	prefix: text('prefix'),
	key: text('key').notNull(),
	refillInterval: integer('refill_interval'),
	refillAmount: integer('refill_amount'),
	lastRefillAt: timestamp('last_refill_at', { withTimezone: true }),
	enabled: boolean('enabled').default(true),
	rateLimitEnabled: boolean('rate_limit_enabled').default(true),
	rateLimitTimeWindow: integer('rate_limit_time_window').default(86400000),
	rateLimitMax: integer('rate_limit_max').default(10),
	requestCount: integer('request_count').default(0),
	remaining: integer('remaining'),
	lastRequest: timestamp('last_request', { withTimezone: true }),
	expiresAt: timestamp('expires_at', { withTimezone: true }),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
	updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
	permissions: text('permissions'),
	metadata: text('metadata'),
});

/** Every API key, revoked ones included. */
export const apikeyRecords = pgTable('apikey', { ...apikeyColumns(), deletedAt: deletedAtColumn() }, table => [
	index('apikey_configId_idx').on(table.configId),
	index('apikey_referenceId_idx').on(table.referenceId),
	index('apikey_key_idx').on(table.key),
]);

export const organization = pgTable('organization', {
	id: uuid('id').default(sql`pg_catalog.gen_random_uuid()`).primaryKey(),
	name: text('name').notNull(),
	slug: text('slug').notNull().unique(),
	logo: text('logo'),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
	metadata: text('metadata'),
});

/** The columns of `member`, shared by the table and its live view (which has no `deleted_at`). */
export const memberColumns = () => ({
	id: uuid('id').default(sql`pg_catalog.gen_random_uuid()`).primaryKey(),
	organizationId: uuid('organization_id')
		.notNull()
		.references(() => organization.id, { onDelete: 'cascade' }),
	userId: uuid('user_id')
		.notNull()
		.references(() => userRecords.id, { onDelete: 'cascade' }),
	role: text('role').default('viewer').notNull(),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
});

/** Every membership, removed ones included. */
export const memberRecords = pgTable('member', { ...memberColumns(), deletedAt: deletedAtColumn() }, table => [
	index('member_organizationId_idx').on(table.organizationId),
	index('member_userId_idx').on(table.userId),
]);

export const invitation = pgTable(
	'invitation',
	{
		id: uuid('id').default(sql`pg_catalog.gen_random_uuid()`).primaryKey(),
		organizationId: uuid('organization_id')
			.notNull()
			.references(() => organization.id, { onDelete: 'cascade' }),
		email: text('email').notNull(),
		role: text('role'),
		status: text('status').default('pending').notNull(),
		expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
		inviterId: uuid('inviter_id')
			.notNull()
			.references(() => userRecords.id, { onDelete: 'cascade' }),
	},
	table => [index('invitation_organizationId_idx').on(table.organizationId), index('invitation_email_idx').on(table.email)]
);

export const rateLimit = pgTable('rate_limit', {
	id: uuid('id').default(sql`pg_catalog.gen_random_uuid()`).primaryKey(),
	key: text('key').notNull().unique(),
	count: integer('count').notNull(),
	lastRequest: bigint('last_request', { mode: 'number' }).notNull(),
});
