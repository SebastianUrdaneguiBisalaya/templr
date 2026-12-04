/**
 * The API key operations wired to the request: the user from the Better Auth
 * session and the page refresh of `next/cache`. Server only: used by the
 * Server Actions (`actions.ts`) and by Server Components to read.
 *
 * @example
 * ```tsx
 * // A Server Component
 * const keys = await apiKeysForRequest.list(workspaceId);
 * ```
 *
 * @module
 */

import { apiKeyOperations } from '@templr/api';
import { createWorkspaceApiKey, getWorkspaceRateLimit, listWorkspaceApiKeys, listWorkspaceApiKeysPage, revokeWorkspaceApiKey, setApiKeyRateLimit, setWorkspaceRateLimit } from '@templr/auth';
import { configuredQuotas } from '@templr/billing';
import { refresh } from 'next/cache';
import { currentEntitledUserId } from '../billing/server';

/** The API key operations for the current request. */
export const apiKeysForRequest = apiKeyOperations({
	apiKeys: { createWorkspaceApiKey, getWorkspaceRateLimit, listWorkspaceApiKeys, listWorkspaceApiKeysPage, revokeWorkspaceApiKey, setApiKeyRateLimit, setWorkspaceRateLimit },
	currentUser: currentEntitledUserId,
	quotas: configuredQuotas,
	refresh,
});
