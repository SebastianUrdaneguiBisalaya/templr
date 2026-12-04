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
import type { CreateApiKeyInput, CreatedApiKey, RateLimit } from '@templr/auth';
import type { QuotaService } from '@templr/billing';
import { BillingError } from '@templr/billing/errors';
import { pageQuerySchema } from '@templr/database/pagination';
import { z } from 'zod';
import { withinQuota } from '../actions/quota';
import { type PackageResult, type SessionDeps, sessionRunners } from '../actions/run';

/** The `@templr/auth` functions the operations use. */
export type ApiKeysApi = Pick<
	typeof authPackage,
	'createWorkspaceApiKey' | 'getWorkspaceRateLimit' | 'listWorkspaceApiKeys' | 'listWorkspaceApiKeysPage' | 'revokeWorkspaceApiKey' | 'setApiKeyRateLimit' | 'setWorkspaceRateLimit'
>;

/** What the operations depend on. */
export interface ApiKeyOperationsDeps extends SessionDeps {
	/** The auth package. */
	readonly apiKeys: ApiKeysApi;
	/** The quotas of the instance; `null` without billing (nothing is limited). */
	readonly quotas: Pick<QuotaService, 'checkApiKey' | 'rateLimitCap'> | null;
}

/** The window of the rate limit given to a key that would otherwise exceed the plan: one minute. */
const CAPPED_WINDOW_SECONDS = 60;

/**
 * Requests per minute a rate limit allows; `null` when it is disabled (unlimited).
 *
 * @param rateLimit - The rate limit of a key or of the workspace.
 */
export function requestsPerMinute(rateLimit: RateLimit): number | null {
	return rateLimit.enabled ? (rateLimit.maxRequests * 60) / rateLimit.windowSeconds : null;
}

/**
 * Whether a rate limit stays within the plan's maximum requests per minute;
 * a disabled rate limit only fits an unlimited plan.
 *
 * @param rateLimit - The rate limit to check.
 * @param cap - The plan's maximum, or `null` for unlimited.
 */
export function rateLimitWithin(rateLimit: RateLimit, cap: number | null): boolean {
	if (cap === null) return true;
	const perMinute = requestsPerMinute(rateLimit);
	return perMinute !== null && perMinute <= cap;
}

/** The error of a rate limit over the plan's maximum. */
function rateLimitExceeded(cap: number): { readonly error: BillingError; readonly ok: false } {
	return { error: new BillingError('quota_exceeded', `The plan allows ${cap} requests per minute per API key.`), ok: false };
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
	const { apiKeys, quotas } = deps;
	const { read, write } = sessionRunners(deps);

	/** Runs `operation` if `rateLimit` fits the plan of the workspace owner. */
	async function withinRateLimit<T>(userId: string, workspaceId: string, rateLimit: RateLimit, operation: () => Promise<PackageResult<T>>): Promise<PackageResult<T>> {
		if (!quotas) return await operation();
		const cap = await quotas.rateLimitCap(workspaceId, { userId });
		if (!cap.ok) return cap;
		const limit = cap.data;
		return limit === null || rateLimitWithin(rateLimit, limit) ? await operation() : rateLimitExceeded(limit);
	}

	/**
	 * Creates a key within the keys quota. A rate limit chosen for the key must
	 * fit the plan; without one, the key gets the workspace default, or the
	 * plan's maximum per minute when the default does not fit.
	 */
	async function create(userId: string, workspaceId: string, input: CreateApiKeyInput): Promise<PackageResult<CreatedApiKey>> {
		return await withinQuota(quotas ? () => quotas.checkApiKey(workspaceId, { userId }) : null, async () => {
			if (!quotas) return await apiKeys.createWorkspaceApiKey(userId, workspaceId, input);
			const cap = await quotas.rateLimitCap(workspaceId, { userId });
			if (!cap.ok) return cap;
			const limit = cap.data;
			if (limit === null) return await apiKeys.createWorkspaceApiKey(userId, workspaceId, input);
			if (input.rateLimit) return rateLimitWithin(input.rateLimit, limit) ? await apiKeys.createWorkspaceApiKey(userId, workspaceId, input) : rateLimitExceeded(limit);
			if (limit < 1) return rateLimitExceeded(limit);
			const fallback = await apiKeys.getWorkspaceRateLimit(userId, workspaceId);
			if (!fallback.ok) return fallback;
			const rateLimit: RateLimit = rateLimitWithin(fallback.data, limit) ? fallback.data : { enabled: true, maxRequests: limit, windowSeconds: CAPPED_WINDOW_SECONDS };
			return await apiKeys.createWorkspaceApiKey(userId, workspaceId, { ...input, rateLimit });
		});
	}

	return {
		/** Creates a key within the plan's keys quota and rate limit. The result carries the full key, which cannot be read again. Requires `apiKey:create`. */
		create: (workspaceId: string, input: CreateApiKeyInput) => write(workspaceArgs, { workspaceId }, (userId, args) => create(userId, args.workspaceId, input)),

		/** The workspace's default rate limit for new keys. Requires `apiKey:read`. */
		getWorkspaceRateLimit: (workspaceId: string) => read(workspaceArgs, { workspaceId }, (userId, args) => apiKeys.getWorkspaceRateLimit(userId, args.workspaceId)),

		/** Lists every key of the workspace, newest first, without the keys themselves, e.g. to name the keys of the audit log. Requires `apiKey:read`. */
		list: (workspaceId: string) => read(workspaceArgs, { workspaceId }, (userId, args) => apiKeys.listWorkspaceApiKeys(userId, args.workspaceId)),

		/** Lists the workspace's keys one page at a time, newest first, without the keys themselves. Requires `apiKey:read`. */
		listPage: (workspaceId: string, query?: ApiKeyListQueryInput) =>
			read(pageArgs, { query, workspaceId }, (userId, args) => apiKeys.listWorkspaceApiKeysPage(userId, args.workspaceId, args.query)),

		/** Revokes a key; requests made with it are rejected from then on. Requires `apiKey:delete`. */
		revoke: (workspaceId: string, keyId: string) => write(keyArgs, { keyId, workspaceId }, (userId, args) => apiKeys.revokeWorkspaceApiKey(userId, args.workspaceId, args.keyId)),

		/** Changes the rate limit of a key, within the plan's maximum per minute. Requires `apiKey:update`. */
		setKeyRateLimit: (workspaceId: string, keyId: string, rateLimit: RateLimit) =>
			write(keyArgs, { keyId, workspaceId }, (userId, args) =>
				withinRateLimit(userId, args.workspaceId, rateLimit, () => apiKeys.setApiKeyRateLimit(userId, args.workspaceId, args.keyId, rateLimit))
			),

		/** Changes the workspace's default rate limit, within the plan's maximum per minute; existing keys keep theirs. Requires `apiKey:update`. */
		setWorkspaceRateLimit: (workspaceId: string, rateLimit: RateLimit) =>
			write(workspaceArgs, { workspaceId }, (userId, args) => withinRateLimit(userId, args.workspaceId, rateLimit, () => apiKeys.setWorkspaceRateLimit(userId, args.workspaceId, rateLimit))),
	};
}

/** The API key operations. */
export type ApiKeyOperations = ReturnType<typeof apiKeyOperations>;
