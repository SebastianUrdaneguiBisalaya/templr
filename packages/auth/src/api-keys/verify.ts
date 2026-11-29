/**
 * Authenticates requests made with a workspace API key.
 *
 * @module
 */

import { auth } from '../authentication/auth';
import type { WorkspacePermission } from '../authorization/permissions';
import { type AuthResult, failure, success } from '../errors';
import { readApiKey } from './request';
import { type ApiKeyScope, scopeAllows, scopeOf } from './scopes';

/** A request authenticated with an API key. */
export interface ApiKeyAccess {
	/** The id of the key, e.g. for logs. */
	readonly keyId: string;
	/** What the key may do. */
	readonly scope: ApiKeyScope;
	/** The workspace that owns the key, safe to use as a query filter. */
	readonly workspaceId: string;
}

/**
 * Checks the API key of a request and that its scope grants the permission.
 * Missing, unknown, disabled and expired keys get `unauthorized`; valid keys
 * whose scope lacks the permission get `forbidden`.
 *
 * @param headers - The request headers (`x-api-key` or `Authorization: Bearer`).
 * @param permission - The template actions to authorize.
 *
 * @example
 * ```ts
 * const access = await requireApiKey(request.headers, { template: ['read'] });
 * if (!access.ok) return toResponse(access.error); // 401 / 403
 * // filter every query by access.data.workspaceId
 * ```
 */
export async function requireApiKey(headers: Headers, permission: WorkspacePermission): Promise<AuthResult<ApiKeyAccess>> {
	const key = readApiKey(headers);
	if (!key) return failure('unauthorized', 'An API key is required.');

	try {
		const result = await auth.api.verifyApiKey({ body: { key } });
		if (!result.valid || !result.key) return failure('unauthorized', 'Invalid or expired API key.');

		const scope = scopeOf(result.key.permissions);
		if (!scope || !scopeAllows(scope, permission)) return failure('forbidden', 'This API key does not allow this action.');
		return success({ keyId: result.key.id, scope, workspaceId: result.key.referenceId });
	} catch (thrown) {
		return failure('unauthorized', 'Invalid or expired API key.', thrown instanceof Error ? thrown : new Error('Could not verify the API key.', { cause: thrown }));
	}
}
