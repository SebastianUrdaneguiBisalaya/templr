/**
 * API key operations of the web app: create (the key is returned only
 * once), list, revoke and change rate limits, for a key or as the workspace
 * default. The user comes from the session; `@templr/auth` checks that they
 * are an owner or admin of the workspace (`apiKey:*` permissions).
 *
 * Dependencies are injected so tests run without Next.js or a database.
 *
 * @module
 */

import type * as authPackage from '@templr/auth';
import type { CreateApiKeyInput, RateLimit } from '@templr/auth';
import { pageQuerySchema } from '@templr/database/pagination';
import { z } from 'zod';
import { type SessionDeps, sessionRunners } from '../actions/run';

/** The `@templr/auth` functions the operations use. */
export type ApiKeysApi = Pick<
	typeof authPackage,
	'createWorkspaceApiKey' | 'getWorkspaceRateLimit' | 'listWorkspaceApiKeys' | 'listWorkspaceApiKeysPage' | 'revokeWorkspaceApiKey' | 'setApiKeyRateLimit' | 'setWorkspaceRateLimit'
>;

/** What the operations depend on. */
export interface ApiKeyOperationsDeps extends SessionDeps {
	/** The auth package. */
	readonly apiKeys: ApiKeysApi;
}

/**
 * Arguments arrive from the client and are only checked for shape here; the
 * package validates names, scopes, expirations, rate limits and ids
 * (malformed or inaccessible ids return `not_found`).
 */
const workspaceArgs = z.object({ workspaceId: z.string() });
const keyArgs = workspaceArgs.extend({ keyId: z.string() });
const pageArgs = workspaceArgs.extend({ query: pageQuerySchema.prefault({}) });

/** `cursor` and `limit` of the API keys page, both optional. */
export type ApiKeyListQueryInput = z.input<typeof pageQuerySchema>;

/**
 * Creates the API key operations.
 *
 * @param deps - The session reader, the page refresh and the auth package.
 */
export function apiKeyOperations(deps: ApiKeyOperationsDeps) {
	const { apiKeys } = deps;
	const { read, write } = sessionRunners(deps);

	return {
		/** Creates a key. The result carries the full key, which cannot be read again. Requires `apiKey:create`. */
		create: (workspaceId: string, input: CreateApiKeyInput) => write(workspaceArgs, { workspaceId }, (userId, args) => apiKeys.createWorkspaceApiKey(userId, args.workspaceId, input)),

		/** The workspace's default rate limit for new keys. Requires `apiKey:read`. */
		getWorkspaceRateLimit: (workspaceId: string) => read(workspaceArgs, { workspaceId }, (userId, args) => apiKeys.getWorkspaceRateLimit(userId, args.workspaceId)),

		/** Lists every key of the workspace, newest first, without the keys themselves, e.g. to name the keys of the audit log. Requires `apiKey:read`. */
		list: (workspaceId: string) => read(workspaceArgs, { workspaceId }, (userId, args) => apiKeys.listWorkspaceApiKeys(userId, args.workspaceId)),

		/** Lists the workspace's keys one page at a time, newest first, without the keys themselves. Requires `apiKey:read`. */
		listPage: (workspaceId: string, query?: ApiKeyListQueryInput) =>
			read(pageArgs, { query, workspaceId }, (userId, args) => apiKeys.listWorkspaceApiKeysPage(userId, args.workspaceId, args.query)),

		/** Revokes a key; requests made with it are rejected from then on. Requires `apiKey:delete`. */
		revoke: (workspaceId: string, keyId: string) => write(keyArgs, { keyId, workspaceId }, (userId, args) => apiKeys.revokeWorkspaceApiKey(userId, args.workspaceId, args.keyId)),

		/** Changes the rate limit of a key. Requires `apiKey:update`. */
		setKeyRateLimit: (workspaceId: string, keyId: string, rateLimit: RateLimit) =>
			write(keyArgs, { keyId, workspaceId }, (userId, args) => apiKeys.setApiKeyRateLimit(userId, args.workspaceId, args.keyId, rateLimit)),

		/** Changes the workspace's default rate limit; existing keys keep theirs. Requires `apiKey:update`. */
		setWorkspaceRateLimit: (workspaceId: string, rateLimit: RateLimit) =>
			write(workspaceArgs, { workspaceId }, (userId, args) => apiKeys.setWorkspaceRateLimit(userId, args.workspaceId, rateLimit)),
	};
}

/** The API key operations. */
export type ApiKeyOperations = ReturnType<typeof apiKeyOperations>;
