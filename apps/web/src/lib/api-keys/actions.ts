'use server';

/**
 * Server Actions for API keys, called from Client Components. Server
 * Components read keys and settings with `apiKeysForRequest` (`server.ts`). Only owners and
 * admins may use them; every other member gets `forbidden`. Writes refresh
 * the current page on success.
 *
 * @module
 */

import type { CreateApiKeyInput, CreatedApiKey, RateLimit, RevokedApiKey } from '@templr/auth';
import type { ActionResult } from '../actions/result';
import { apiKeysForRequest } from './server';

/** Creates a key. Show `key` to the user now: it cannot be read again. */
export async function createApiKeyAction(workspaceId: string, input: CreateApiKeyInput): Promise<ActionResult<CreatedApiKey>> {
	return await apiKeysForRequest.create(workspaceId, input);
}

/** Revokes a key immediately. */
export async function revokeApiKeyAction(workspaceId: string, keyId: string): Promise<ActionResult<RevokedApiKey>> {
	return await apiKeysForRequest.revoke(workspaceId, keyId);
}

/** Changes the rate limit of a key. */
export async function setApiKeyRateLimitAction(workspaceId: string, keyId: string, rateLimit: RateLimit): Promise<ActionResult<RateLimit>> {
	return await apiKeysForRequest.setKeyRateLimit(workspaceId, keyId, rateLimit);
}

/** Changes the workspace's default rate limit for new keys. */
export async function setWorkspaceRateLimitAction(workspaceId: string, rateLimit: RateLimit): Promise<ActionResult<RateLimit>> {
	return await apiKeysForRequest.setWorkspaceRateLimit(workspaceId, rateLimit);
}
