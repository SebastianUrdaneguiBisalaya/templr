/**
 * The tables of Better Auth. `user`, `apikey` and `member` are soft-deletable:
 * the app and Better Auth use their `live_*` views (`live.ts`), not the
 * tables exported here as `*Records`.
 *
 * @module
 */

import { sql } from 'drizzle-orm';
import { bigint, boolean, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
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

export const jwks = pgTable('jwks', {
	id: uuid('id').default(sql`pg_catalog.gen_random_uuid()`).primaryKey(),
	publicKey: text('public_key').notNull(),
	privateKey: text('private_key').notNull(),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
	expiresAt: timestamp('expires_at', { withTimezone: true }),
	alg: text('alg'),
	crv: text('crv'),
});

export const oauthClient = pgTable(
	'oauth_client',
	{
		id: uuid('id').default(sql`pg_catalog.gen_random_uuid()`).primaryKey(),
		clientId: text('client_id').notNull().unique(),
		clientSecret: text('client_secret'),
		clientDiscoveryId: text('client_discovery_id'),
		disabled: boolean('disabled').default(false),
		skipConsent: boolean('skip_consent'),
		enableEndSession: boolean('enable_end_session'),
		subjectType: text('subject_type'),
		scopes: text('scopes').array(),
		clientCredentialsScopes: text('client_credentials_scopes').array().default([]),
		userId: uuid('user_id').references(() => userRecords.id, { onDelete: 'cascade' }),
		createdAt: timestamp('created_at', { withTimezone: true }),
		updatedAt: timestamp('updated_at', { withTimezone: true }),
		name: text('name'),
		uri: text('uri'),
		icon: text('icon'),
		contacts: text('contacts').array(),
		tos: text('tos'),
		policy: text('policy'),
		softwareId: text('software_id'),
		softwareVersion: text('software_version'),
		softwareStatement: text('software_statement'),
		redirectUris: text('redirect_uris').array().notNull(),
		postLogoutRedirectUris: text('post_logout_redirect_uris').array(),
		backchannelLogoutUri: text('backchannel_logout_uri'),
		backchannelLogoutSessionRequired: boolean('backchannel_logout_session_required'),
		tokenEndpointAuthMethod: text('token_endpoint_auth_method'),
		applicationType: text('application_type'),
		jwks: text('jwks'),
		jwksUri: text('jwks_uri'),
		grantTypes: text('grant_types').array(),
		responseTypes: text('response_types').array(),
		requirePKCE: boolean('require_pkce'),
		dpopBoundAccessTokens: boolean('dpop_bound_access_tokens').default(false),
		referenceId: text('reference_id'),
		metadata: jsonb('metadata'),
	},
	table => [index('oauthClient_userId_idx').on(table.userId)]
);

export const oauthResource = pgTable('oauth_resource', {
	id: uuid('id').default(sql`pg_catalog.gen_random_uuid()`).primaryKey(),
	identifier: text('identifier').notNull().unique(),
	name: text('name').notNull(),
	accessTokenTtl: integer('access_token_ttl'),
	refreshTokenTtl: integer('refresh_token_ttl'),
	signingAlgorithm: text('signing_algorithm'),
	signingKeyId: text('signing_key_id'),
	allowedScopes: text('allowed_scopes').array(),
	customClaims: jsonb('custom_claims'),
	dpopBoundAccessTokensRequired: boolean('dpop_bound_access_tokens_required').default(false),
	disabled: boolean('disabled').default(false),
	createdAt: timestamp('created_at', { withTimezone: true }),
	updatedAt: timestamp('updated_at', { withTimezone: true }),
	policyVersion: integer('policy_version').default(1),
	metadata: jsonb('metadata'),
});

export const oauthClientResource = pgTable(
	'oauth_client_resource',
	{
		id: uuid('id').default(sql`pg_catalog.gen_random_uuid()`).primaryKey(),
		clientId: text('client_id')
			.notNull()
			.references(() => oauthClient.clientId, { onDelete: 'cascade' }),
		resourceId: text('resource_id')
			.notNull()
			.references(() => oauthResource.identifier, { onDelete: 'cascade' }),
		metadata: jsonb('metadata'),
		createdAt: timestamp('created_at', { withTimezone: true }),
	},
	table => [
		uniqueIndex('oauthClientResource_clientId_resourceId_uidx').on(table.clientId, table.resourceId),
		index('oauthClientResource_clientId_idx').on(table.clientId),
		index('oauthClientResource_resourceId_idx').on(table.resourceId),
	]
);

export const oauthRefreshToken = pgTable(
	'oauth_refresh_token',
	{
		id: uuid('id').default(sql`pg_catalog.gen_random_uuid()`).primaryKey(),
		token: text('token').notNull().unique(),
		clientId: text('client_id')
			.notNull()
			.references(() => oauthClient.clientId, { onDelete: 'cascade' }),
		sessionId: uuid('session_id').references(() => session.id, {
			onDelete: 'set null',
		}),
		userId: uuid('user_id')
			.notNull()
			.references(() => userRecords.id, { onDelete: 'cascade' }),
		referenceId: text('reference_id'),
		authorizationCodeId: text('authorization_code_id'),
		resources: text('resources').array(),
		requestedUserInfoClaims: text('requested_user_info_claims').array(),
		expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
		revoked: timestamp('revoked', { withTimezone: true }),
		rotatedAt: timestamp('rotated_at', { withTimezone: true }),
		rotationReplayResponse: text('rotation_replay_response'),
		rotationReplayExpiresAt: timestamp('rotation_replay_expires_at', { withTimezone: true }),
		authTime: timestamp('auth_time', { withTimezone: true }),
		confirmation: jsonb('confirmation'),
		scopes: text('scopes').array().notNull(),
	},
	table => [
		index('oauthRefreshToken_clientId_idx').on(table.clientId),
		index('oauthRefreshToken_sessionId_idx').on(table.sessionId),
		index('oauthRefreshToken_userId_idx').on(table.userId),
		index('oauthRefreshToken_authorizationCodeId_idx').on(table.authorizationCodeId),
	]
);

export const oauthAccessToken = pgTable(
	'oauth_access_token',
	{
		id: uuid('id').default(sql`pg_catalog.gen_random_uuid()`).primaryKey(),
		token: text('token').notNull().unique(),
		clientId: text('client_id')
			.notNull()
			.references(() => oauthClient.clientId, { onDelete: 'cascade' }),
		sessionId: uuid('session_id').references(() => session.id, {
			onDelete: 'set null',
		}),
		userId: uuid('user_id').references(() => userRecords.id, { onDelete: 'cascade' }),
		referenceId: text('reference_id'),
		authorizationCodeId: text('authorization_code_id'),
		resources: text('resources').array(),
		requestedUserInfoClaims: text('requested_user_info_claims').array(),
		refreshId: uuid('refresh_id').references(() => oauthRefreshToken.id, {
			onDelete: 'cascade',
		}),
		expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
		revoked: timestamp('revoked', { withTimezone: true }),
		confirmation: jsonb('confirmation'),
		scopes: text('scopes').array().notNull(),
	},
	table => [
		index('oauthAccessToken_clientId_idx').on(table.clientId),
		index('oauthAccessToken_sessionId_idx').on(table.sessionId),
		index('oauthAccessToken_userId_idx').on(table.userId),
		index('oauthAccessToken_authorizationCodeId_idx').on(table.authorizationCodeId),
		index('oauthAccessToken_refreshId_idx').on(table.refreshId),
	]
);

export const oauthConsent = pgTable(
	'oauth_consent',
	{
		id: uuid('id').default(sql`pg_catalog.gen_random_uuid()`).primaryKey(),
		clientId: text('client_id')
			.notNull()
			.references(() => oauthClient.clientId, { onDelete: 'cascade' }),
		userId: uuid('user_id').references(() => userRecords.id, { onDelete: 'cascade' }),
		referenceId: text('reference_id'),
		resources: text('resources').array(),
		requestedUserInfoClaims: text('requested_user_info_claims').array(),
		scopes: text('scopes').array().notNull(),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
	},
	table => [index('oauthConsent_clientId_idx').on(table.clientId), index('oauthConsent_userId_idx').on(table.userId)]
);

export const oauthClientAssertion = pgTable('oauth_client_assertion', {
	id: uuid('id').default(sql`pg_catalog.gen_random_uuid()`).primaryKey(),
	expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
});

export const rateLimit = pgTable('rate_limit', {
	id: uuid('id').default(sql`pg_catalog.gen_random_uuid()`).primaryKey(),
	key: text('key').notNull().unique(),
	count: integer('count').notNull(),
	lastRequest: bigint('last_request', { mode: 'number' }).notNull(),
});
