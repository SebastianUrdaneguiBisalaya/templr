/**
 * Creating workspace API keys. The scope is stored as the key's permissions,
 * which Better Auth only accepts from the server, so keys with a scope are
 * created here instead of from the client. Listing and revoking use the
 * Better Auth endpoints (`apiKey.list`, `apiKey.delete`), which check the
 * caller's `apiKey` permissions in the workspace.
 *
 * @module
 */

import { z } from 'zod';
import { auth } from '../authentication/auth';
import { requireWorkspaceAccess } from '../authorization/workspace-access';
import { type AuthResult, failure, success } from '../errors';
import { type ApiKeyExpiration, apiKeyExpirationSchema, expiresInSeconds } from './expiration';
import { type ApiKeyScope, apiKeyScopeSchema, permissionsOf } from './scopes';

const EXPIRATION_MESSAGES = {
	invalid: 'Invalid expiration.',
	too_late: 'The expiration date must be at most 365 days ahead.',
	too_soon: 'The expiration date must be at least 1 day ahead.',
} as const;

export const createApiKeyInputSchema = z.object({
	expiration: apiKeyExpirationSchema,
	name: z.string().trim().min(1, { error: 'The name is required.' }).max(64, { error: 'The name must not exceed 64 characters.' }),
	scope: apiKeyScopeSchema,
});

/** What the creator of a key chooses. */
export interface CreateApiKeyInput {
	/** When the key expires; fixed forever. */
	readonly expiration: ApiKeyExpiration;
	/** A name to recognize the key. */
	readonly name: string;
	/** What the key may do. */
	readonly scope: ApiKeyScope;
}

/** A newly created key. `key` is shown once: only its hash is stored. */
export interface CreatedApiKey {
	readonly expiresAt: Date | null;
	readonly id: string;
	/** The full key. It cannot be read again. */
	readonly key: string;
	readonly name: string;
	readonly scope: ApiKeyScope;
	/** The first characters of the key, kept to recognize it in lists. */
	readonly start: string | null;
	readonly workspaceId: string;
}

/**
 * Creates an API key for a workspace.
 *
 * @param userId - The session user's id; never from the client.
 * @param workspaceId - The workspace that will own the key.
 * @param input - Name, scope and expiration.
 * @returns The key, `not_found` / `forbidden` when the user may not create keys, or a `validation_error`.
 */
export async function createWorkspaceApiKey(userId: string, workspaceId: string, input: CreateApiKeyInput): Promise<AuthResult<CreatedApiKey>> {
	const access = await requireWorkspaceAccess(userId, workspaceId, { apiKey: ['create'] });
	if (!access.ok) return access;

	const parsed = createApiKeyInputSchema.safeParse(input);
	if (!parsed.success) return failure('validation_error', z.prettifyError(parsed.error));

	const expiresIn = expiresInSeconds(parsed.data.expiration);
	if (!expiresIn.ok) return failure('validation_error', EXPIRATION_MESSAGES[expiresIn.error]);

	try {
		const created = await auth.api.createApiKey({
			body: { expiresIn: expiresIn.seconds, name: parsed.data.name, organizationId: access.data.workspaceId, permissions: permissionsOf(parsed.data.scope), userId },
		});
		return success({
			expiresAt: created.expiresAt,
			id: created.id,
			key: created.key,
			name: parsed.data.name,
			scope: parsed.data.scope,
			start: created.start,
			workspaceId: access.data.workspaceId,
		});
	} catch (thrown) {
		return failure('database_error', 'Could not create the API key.', thrown instanceof Error ? thrown : new Error('Could not create the API key.', { cause: thrown }));
	}
}
