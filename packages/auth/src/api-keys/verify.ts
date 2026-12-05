/**
 * Authenticates requests made with a workspace API key.
 *
 * @module
 */

import { z } from 'zod';
import { auth } from '../authentication/auth';
import type { WorkspacePermission } from '../authorization/permissions';
import { type AuthResult, failure, success } from '../errors';
import { readApiKey } from './request';
import { type ApiKeyGrant, type ApiKeyScope, grantsOf, scopeAllows, scopeOf } from './scopes';

/** The error Better Auth reports for a key over its rate limit; `tryAgainIn` is in milliseconds. */
const rateLimitedSchema = z.object({ code: z.literal('RATE_LIMITED'), details: z.object({ tryAgainIn: z.number().nonnegative() }).optional() });

/**
 * Seconds to wait before retrying when a verification failed because of the
 * key's rate limit, or `null` when it failed for any other reason.
 *
 * @param error - The `error` of the Better Auth verification result.
 */
export function retryAfterOf(error: object | null | undefined): number | null {
	const parsed = rateLimitedSchema.safeParse(error);
	if (!parsed.success) return null;
	return Math.max(1, Math.ceil((parsed.data.details?.tryAgainIn ?? 1000) / 1000));
}

/** A request authenticated with an API key. */
export interface ApiKeyAccess {
	/** What else the key may do, e.g. `audit`. */
	readonly grants: readonly ApiKeyGrant[];
	/** The id of the key, e.g. for logs. */
	readonly keyId: string;
	/** What the key may do with templates. */
	readonly scope: ApiKeyScope;
	/** The workspace that owns the key, safe to use as a query filter. */
	readonly workspaceId: string;
}

/**
 * Checks the API key of a request and that its scope and grants allow the permission.
 * Missing, unknown, disabled and expired keys get `unauthorized`; keys over
 * their rate limit get `rate_limited` with `retryAfterSeconds`; valid keys
 * whose scope lacks the permission get `forbidden`.
 *
 * @param headers - The request headers (`x-api-key` or `Authorization: Bearer`).
 * @param permission - The actions to authorize, e.g. `{ template: ['read'] }` or `{ auditLog: ['read'] }`.
 *
 * @example
 * ```ts
 * const access = await requireApiKey(request.headers, { template: ['read'] });
 * if (!access.ok) return toResponse(access.error); // 401 / 403 / 429 (Retry-After: access.error.retryAfterSeconds)
 * // filter every query by access.data.workspaceId
 * ```
 */
export async function requireApiKey(headers: Headers, permission: WorkspacePermission): Promise<AuthResult<ApiKeyAccess>> {
	const key = readApiKey(headers);
	if (!key) return failure('unauthorized', 'An API key is required.');

	try {
		const result = await auth.api.verifyApiKey({ body: { key } });
		if (!result.valid || !result.key) {
			const retryAfter = retryAfterOf(result.error);
			if (retryAfter !== null) return failure('rate_limited', 'Rate limit exceeded. Try again later.', undefined, retryAfter);
			return failure('unauthorized', 'Invalid or expired API key.');
		}

		const scope = scopeOf(result.key.permissions);
		const grants = grantsOf(result.key.permissions);
		if (!scope || !scopeAllows(scope, permission, grants)) return failure('forbidden', 'This API key does not allow this action.');
		return success({ grants, keyId: result.key.id, scope, workspaceId: result.key.referenceId });
	} catch (thrown) {
		return failure('unauthorized', 'Invalid or expired API key.', thrown instanceof Error ? thrown : new Error('Could not verify the API key.', { cause: thrown }));
	}
}
