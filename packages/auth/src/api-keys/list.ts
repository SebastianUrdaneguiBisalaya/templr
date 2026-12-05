/**
 * Listing and revoking the API keys of a workspace. Listings never include
 * the key or its hash. Revoking deletes the key, so the next request made
 * with it is rejected.
 *
 * @module
 */

import { recordAuditEvent, userActor } from '@templr/audit';
import { db } from '@templr/database';
import { afterCursor, countOf, cursorTimestamp, type Page, type PageQuery, pageOf } from '@templr/database/pagination';
import { apikey } from '@templr/database/schema';
import { and, count, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { requireWorkspaceAccess } from '../authorization/workspace-access';
import { type AuthResult, attempt, failure, success } from '../errors';
import { fromKeyFields, type RateLimit } from './rate-limit';
import { type ApiKeyGrant, type ApiKeyScope, grantsOf, scopeOf } from './scopes';

/** An API key as listed: everything except the key itself. */
export interface ApiKeySummary {
	readonly createdAt: Date;
	/** `null` for keys that never expire. */
	readonly expiresAt: Date | null;
	/** What else the key may do besides its scope, e.g. `audit`. */
	readonly grants: readonly ApiKeyGrant[];
	readonly id: string;
	/** When the key was last used; `null` when never. */
	readonly lastUsedAt: Date | null;
	readonly name: string | null;
	readonly rateLimit: RateLimit;
	/** `null` when the stored permissions do not match a scope. */
	readonly scope: ApiKeyScope | null;
	/** The first characters of the key, to recognize it. */
	readonly start: string | null;
}

/** The only columns read for a listing; the key hash is never selected. */
const summaryColumns = {
	createdAt: apikey.createdAt,
	expiresAt: apikey.expiresAt,
	id: apikey.id,
	lastRequest: apikey.lastRequest,
	name: apikey.name,
	permissions: apikey.permissions,
	rateLimitEnabled: apikey.rateLimitEnabled,
	rateLimitMax: apikey.rateLimitMax,
	rateLimitTimeWindow: apikey.rateLimitTimeWindow,
	start: apikey.start,
};

/** A row read with {@link summaryColumns}. */
export interface ApiKeySummaryRow {
	readonly createdAt: Date;
	readonly expiresAt: Date | null;
	readonly id: string;
	readonly lastRequest: Date | null;
	readonly name: string | null;
	/** JSON stored by Better Auth, e.g. `{"template":["read"]}`. */
	readonly permissions: string | null;
	readonly rateLimitEnabled: boolean | null;
	readonly rateLimitMax: number | null;
	readonly rateLimitTimeWindow: number | null;
	readonly start: string | null;
}

const permissionsSchema = z.record(z.string(), z.array(z.string()));

/** Parses the stored permissions; anything malformed counts as none. */
function parsePermissions(value: string | null): Readonly<Record<string, readonly string[]>> | null {
	if (value === null) return null;
	try {
		const parsed = permissionsSchema.safeParse(JSON.parse(value));
		return parsed.success ? parsed.data : null;
	} catch {
		return null;
	}
}

/**
 * Maps a stored key to its summary.
 *
 * @param row - The key's listed columns.
 */
export function toApiKeySummary(row: ApiKeySummaryRow): ApiKeySummary {
	return {
		createdAt: row.createdAt,
		expiresAt: row.expiresAt,
		id: row.id,
		lastUsedAt: row.lastRequest,
		name: row.name,
		rateLimit: fromKeyFields({ rateLimitEnabled: row.rateLimitEnabled ?? false, rateLimitMax: row.rateLimitMax, rateLimitTimeWindow: row.rateLimitTimeWindow }),
		grants: grantsOf(parsePermissions(row.permissions)),
		scope: scopeOf(parsePermissions(row.permissions)),
		start: row.start,
	};
}

/**
 * Lists every API key of a workspace, newest first, e.g. to name the keys
 * of the audit log. Requires `apiKey:read` (owners and admins).
 *
 * @param userId - The session user's id; never from the client.
 * @param workspaceId - The workspace.
 */
export async function listWorkspaceApiKeys(userId: string, workspaceId: string): Promise<AuthResult<readonly ApiKeySummary[]>> {
	const access = await requireWorkspaceAccess(userId, workspaceId, { apiKey: ['read'] });
	if (!access.ok) return access;

	const rows = await attempt('Could not list the API keys.', () =>
		db.select(summaryColumns).from(apikey).where(eq(apikey.referenceId, access.data.workspaceId)).orderBy(desc(apikey.createdAt), desc(apikey.id))
	);
	return rows.ok ? success(rows.data.map(toApiKeySummary)) : rows;
}

/** A listed row with the cursor timestamp of its creation date. */
export interface ApiKeyPageRow extends ApiKeySummaryRow {
	readonly cursorAt: string;
}

/**
 * Builds a page of key summaries from rows queried with `limit + 1`: the
 * cursor is the creation date and id of the last key.
 *
 * @param rows - The keys, newest first, with one extra row when there is a next page.
 * @param limit - The page size.
 * @param total - Every key of the workspace.
 */
export function toApiKeyPage(rows: readonly ApiKeyPageRow[], limit: number, total: number): Page<ApiKeySummary> {
	const page = pageOf(rows, limit, row => ({ at: row.cursorAt, id: row.id }), total);
	return { ...page, items: page.items.map(toApiKeySummary) };
}

/**
 * Lists the API keys of a workspace, newest first by creation date, one page
 * at a time. Requires `apiKey:read` (owners and admins).
 *
 * @param userId - The session user's id; never from the client.
 * @param workspaceId - The workspace.
 * @param query - The parsed `cursor` and `limit`.
 */
export async function listWorkspaceApiKeysPage(userId: string, workspaceId: string, query: PageQuery): Promise<AuthResult<Page<ApiKeySummary>>> {
	const access = await requireWorkspaceAccess(userId, workspaceId, { apiKey: ['read'] });
	if (!access.ok) return access;

	const filters = eq(apikey.referenceId, access.data.workspaceId);
	const read = await attempt('Could not list the API keys.', () =>
		Promise.all([
			db
				.select({ ...summaryColumns, cursorAt: cursorTimestamp(apikey.createdAt) })
				.from(apikey)
				.where(and(filters, query.cursor ? afterCursor(apikey.createdAt, apikey.id, query.cursor) : undefined))
				.orderBy(desc(apikey.createdAt), desc(apikey.id))
				.limit(query.limit + 1),
			db.select({ total: count() }).from(apikey).where(filters),
		])
	);
	if (!read.ok) return read;
	const [rows, counted] = read.data;
	return success(toApiKeyPage(rows, query.limit, countOf(counted)));
}

/** The id of a revoked key. */
export interface RevokedApiKey {
	readonly id: string;
}

/**
 * Revokes an API key of a workspace (a soft delete: the row is kept, and the
 * key never verifies again). Requires `apiKey:delete`
 * (owners and admins). Keys of other workspaces and malformed ids return `not_found`.
 *
 * @param userId - The session user's id; never from the client.
 * @param workspaceId - The workspace that owns the key.
 * @param keyId - The key.
 */
export async function revokeWorkspaceApiKey(userId: string, workspaceId: string, keyId: string): Promise<AuthResult<RevokedApiKey>> {
	const access = await requireWorkspaceAccess(userId, workspaceId, { apiKey: ['delete'] });
	if (!access.ok) return access;

	const id = z.uuid().safeParse(keyId);
	if (!id.success) return failure('not_found', 'API key not found.');

	const deleted = await attempt('Could not revoke the API key.', () =>
		db
			.delete(apikey)
			.where(and(eq(apikey.id, id.data), eq(apikey.referenceId, access.data.workspaceId)))
			.returning({ id: apikey.id, name: apikey.name })
	);
	if (!deleted.ok) return deleted;
	const row = deleted.data[0];
	if (!row) return failure('not_found', 'API key not found.');
	await recordAuditEvent({ action: 'api_key.revoked', actor: userActor(userId), metadata: { name: row.name }, resourceId: row.id, workspaceId: access.data.workspaceId });
	return success({ id: row.id });
}
