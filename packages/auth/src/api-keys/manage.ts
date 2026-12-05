/**
 * Creating workspace API keys and changing their rate limit. The scope and
 * the rate limit are server-only fields in Better Auth, so keys are created
 * here; the client create and update endpoints are disabled. Listing and
 * revoking are in `list.ts`.
 *
 * @module
 */

import { recordAuditEvent, userActor } from '@templr/audit';
import { db } from '@templr/database';
import { apikey } from '@templr/database/schema';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { auth } from '../authentication/auth';
import { requireWorkspaceAccess } from '../authorization/workspace-access';
import { type AuthResult, attempt, failure, success } from '../errors';
import { type ApiKeyExpiration, apiKeyExpirationSchema, expiresInSeconds } from './expiration';
import { type RateLimit, rateLimitDetails, rateLimitSchema, toKeyFields } from './rate-limit';
import { type ApiKeyGrant, type ApiKeyScope, apiKeyGrantSchema, apiKeyScopeSchema, GRANT_REQUIREMENTS, permissionsOf } from './scopes';
import { readWorkspaceRateLimit } from './settings';

const EXPIRATION_MESSAGES = {
	invalid: 'Invalid expiration.',
	too_late: 'The expiration date must be at most 365 days ahead.',
	too_soon: 'The expiration date must be at least 1 day ahead.',
} as const;

export const createApiKeyInputSchema = z.object({
	expiration: apiKeyExpirationSchema,
	name: z.string().trim().min(1, { error: 'The name is required.' }).max(64, { error: 'The name must not exceed 64 characters.' }),
	grants: z.array(apiKeyGrantSchema).default([]),
	rateLimit: rateLimitSchema.optional(),
	scope: apiKeyScopeSchema,
});

/** What the creator of a key chooses. */
export interface CreateApiKeyInput {
	/** When the key expires; fixed forever. */
	readonly expiration: ApiKeyExpiration;
	/** What else the key may do besides its scope, e.g. `['audit']`. Each needs the creator to have the same access. */
	readonly grants?: readonly ApiKeyGrant[];
	/** A name to recognize the key. */
	readonly name: string;
	/** The key's rate limit. Defaults to the workspace default. */
	readonly rateLimit?: RateLimit;
	/** What the key may do. */
	readonly scope: ApiKeyScope;
}

/** A newly created key. `key` is shown once: only its hash is stored. */
export interface CreatedApiKey {
	readonly expiresAt: Date | null;
	readonly grants: readonly ApiKeyGrant[];
	readonly id: string;
	/** The full key. It cannot be read again. */
	readonly key: string;
	readonly name: string;
	readonly rateLimit: RateLimit;
	readonly scope: ApiKeyScope;
	/** The first characters of the key, kept to recognize it in lists. */
	readonly start: string | null;
	readonly workspaceId: string;
}

/**
 * Creates an API key for a workspace. Requires `apiKey:create`.
 *
 * @param userId - The session user's id; never from the client.
 * @param workspaceId - The workspace that will own the key.
 * @param input - Name, scope, expiration and, optionally, grants and a rate limit.
 * @returns The key, `not_found` / `forbidden` when the user may not create keys or give one of the grants, or a `validation_error`.
 */
export async function createWorkspaceApiKey(userId: string, workspaceId: string, input: CreateApiKeyInput): Promise<AuthResult<CreatedApiKey>> {
	const access = await requireWorkspaceAccess(userId, workspaceId, { apiKey: ['create'] });
	if (!access.ok) return access;

	const parsed = createApiKeyInputSchema.safeParse(input);
	if (!parsed.success) return failure('validation_error', z.prettifyError(parsed.error));
	const grants = [...new Set(parsed.data.grants)];

	// A member can only give a key what they can do themselves.
	for (const grant of grants) {
		const allowed = await requireWorkspaceAccess(userId, workspaceId, GRANT_REQUIREMENTS[grant]);
		if (!allowed.ok) return allowed;
	}

	const expiresIn = expiresInSeconds(parsed.data.expiration);
	if (!expiresIn.ok) return failure('validation_error', EXPIRATION_MESSAGES[expiresIn.error]);

	const rateLimit = parsed.data.rateLimit ? success(parsed.data.rateLimit) : await readWorkspaceRateLimit(access.data.workspaceId);
	if (!rateLimit.ok) return rateLimit;
	const keyRateLimit = rateLimit.data;

	try {
		const created = await auth.api.createApiKey({
			body: {
				...toKeyFields(keyRateLimit),
				expiresIn: expiresIn.seconds,
				name: parsed.data.name,
				organizationId: access.data.workspaceId,
				permissions: permissionsOf(parsed.data.scope, grants),
				userId,
			},
		});
		await recordAuditEvent({
			action: 'api_key.created',
			actor: userActor(userId),
			metadata: { expiresAt: created.expiresAt?.toISOString() ?? null, grants: grants.join(','), name: parsed.data.name, scope: parsed.data.scope },
			resourceId: created.id,
			workspaceId: access.data.workspaceId,
		});
		return success({
			expiresAt: created.expiresAt,
			grants,
			id: created.id,
			key: created.key,
			name: parsed.data.name,
			rateLimit: keyRateLimit,
			scope: parsed.data.scope,
			start: created.start,
			workspaceId: access.data.workspaceId,
		});
	} catch (thrown) {
		return failure('database_error', 'Could not create the API key.', thrown instanceof Error ? thrown : new Error('Could not create the API key.', { cause: thrown }));
	}
}

/**
 * Changes the rate limit of a workspace key. Requires `apiKey:update`. The
 * expiration and the scope stay unchanged.
 *
 * @param userId - The session user's id; never from the client.
 * @param workspaceId - The workspace that owns the key.
 * @param keyId - The key.
 * @param rateLimit - The new rate limit.
 * @returns The saved rate limit, `not_found` when the key is not in the workspace, or a `validation_error`.
 */
export async function setApiKeyRateLimit(userId: string, workspaceId: string, keyId: string, rateLimit: RateLimit): Promise<AuthResult<RateLimit>> {
	const access = await requireWorkspaceAccess(userId, workspaceId, { apiKey: ['update'] });
	if (!access.ok) return access;

	const parsed = rateLimitSchema.safeParse(rateLimit);
	if (!parsed.success) return failure('validation_error', z.prettifyError(parsed.error));

	const keyIdParsed = z.uuid().safeParse(keyId);
	if (!keyIdParsed.success) return failure('not_found', 'API key not found.');

	const rows = await attempt('Could not read the API key.', () =>
		db
			.select({ id: apikey.id })
			.from(apikey)
			.where(and(eq(apikey.id, keyIdParsed.data), eq(apikey.referenceId, access.data.workspaceId)))
			.limit(1)
	);
	if (!rows.ok) return rows;
	if (!rows.data[0]) return failure('not_found', 'API key not found.');

	try {
		await auth.api.updateApiKey({ body: { ...toKeyFields(parsed.data), keyId: keyIdParsed.data, userId } });
		await recordAuditEvent({
			action: 'api_key.rate_limit_changed',
			actor: userActor(userId),
			metadata: rateLimitDetails(parsed.data),
			resourceId: keyIdParsed.data,
			workspaceId: access.data.workspaceId,
		});
		return success(parsed.data);
	} catch (thrown) {
		return failure('database_error', 'Could not update the API key.', thrown instanceof Error ? thrown : new Error('Could not update the API key.', { cause: thrown }));
	}
}
