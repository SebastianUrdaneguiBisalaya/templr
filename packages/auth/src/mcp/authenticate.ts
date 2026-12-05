/**
 * Authenticates MCP requests made with an OAuth access token or a workspace
 * API key.
 *
 * @module
 */

import { db } from '@templr/database';
import { member, oauthConsent } from '@templr/database/schema';
import { createDpopReplayStore, requestToResourceInput, verifyAccessTokenRequest } from 'better-auth/oauth2';
import { and, eq } from 'drizzle-orm';
import type { ApiKeyScope } from '../api-keys/scopes';
import { requireApiKey } from '../api-keys/verify';
import { auth } from '../authentication/auth';
import { env } from '../authentication/env';
import type { WorkspaceRole } from '../authorization/permissions';
import { type AuthResult, attempt, failure, success } from '../errors';
import { accessTokenClaimsSchema, credentialKindOf, decideOAuthAccess, type McpCredentialKind } from './access';
import { mcpResourceOf, WORKSPACE_CLAIM } from './oauth';

/** An authenticated MCP request. */
export interface McpAccess {
	/** What the request may do: `read`, or `write` (which includes reading). */
	readonly access: ApiKeyScope;
	/** The OAuth client of the token; `null` for API keys. */
	readonly clientId: string | null;
	/** The id of the API key, for the audit log; `null` for OAuth tokens. */
	readonly keyId: string | null;
	/** How the request authenticated. */
	readonly method: McpCredentialKind;
	/** The user's roles in the workspace; `null` for API keys, which belong to the workspace. */
	readonly roles: readonly WorkspaceRole[] | null;
	/** The user who approved the OAuth client; `null` for API keys. */
	readonly userId: string | null;
	/** The workspace, safe to use as a query filter. */
	readonly workspaceId: string;
}

/**
 * Authenticates an MCP request with either credential:
 *
 * - **API key**: verified like in the REST API (expiration, revocation, rate
 *   limit); its scope is the access.
 * - **OAuth token**: a JWT signed by Templr for the MCP server (signature,
 *   issuer, audience, expiry and DPoP binding are checked). The token carries
 *   the user and the workspace they picked; the access is the approved scope,
 *   limited by the user's current role. Revoking the app or leaving the
 *   workspace takes effect on the next request.
 *
 * Missing or invalid credentials get `unauthorized`; API keys over their rate
 * limit get `rate_limited`.
 *
 * @param request - The incoming request; DPoP-bound tokens need its method and URL.
 *
 * @example
 * ```ts
 * const caller = await requireMcpAccess(request);
 * if (!caller.ok) return toResponse(caller.error);
 * // filter every query by caller.data.workspaceId; writes need caller.data.access === 'write'
 * ```
 */
export async function requireMcpAccess(request: Request): Promise<AuthResult<McpAccess>> {
	const kind = credentialKindOf(request.headers);
	if (kind === null) return failure('unauthorized', 'An access token or API key is required.');
	return kind === 'api_key' ? await withApiKey(request.headers) : await withOAuthToken(request);
}

/** Authenticates an API key; every key can at least read templates. */
async function withApiKey(headers: Headers): Promise<AuthResult<McpAccess>> {
	const key = await requireApiKey(headers, { template: ['read'] });
	if (!key.ok) return key;
	return success({ access: key.data.scope, clientId: null, keyId: key.data.keyId, method: 'api_key', roles: null, userId: null, workspaceId: key.data.workspaceId });
}

/** Authenticates an OAuth access token issued for the MCP server. */
async function withOAuthToken(request: Request): Promise<AuthResult<McpAccess>> {
	const claims = await verifiedClaims(request);
	if (!claims.ok) return claims;
	const { azp: clientId, scope, sub: userId, [WORKSPACE_CLAIM]: workspaceId } = claims.data;

	const state = await attempt('Could not check the access token.', () =>
		Promise.all([
			db
				.select({ role: member.role })
				.from(member)
				.where(and(eq(member.organizationId, workspaceId), eq(member.userId, userId)))
				.limit(1),
			db
				.select({ id: oauthConsent.id })
				.from(oauthConsent)
				.where(and(eq(oauthConsent.clientId, clientId), eq(oauthConsent.userId, userId), eq(oauthConsent.referenceId, workspaceId)))
				.limit(1),
		])
	);
	if (!state.ok) return state;
	const [members, consents] = state.data;

	const decision = decideOAuthAccess({ connected: consents.length > 0, memberRole: members[0]?.role, scopes: scope.split(' ').filter(Boolean) });
	if (!decision.ok) return decision;
	return success({ access: decision.data.access, clientId, keyId: null, method: 'oauth', roles: decision.data.roles, userId, workspaceId });
}

/**
 * Verifies the token the way `requireMcpAuth` of `@better-auth/mcp` does, with
 * the public signing keys read in-process (no HTTP request) and cached per
 * auth instance.
 */
async function verifiedClaims(request: Request) {
	try {
		const context = await auth.$context;
		const payload = await verifyAccessTokenRequest(requestToResourceInput(request), {
			dpop: { replayStore: createDpopReplayStore(context) },
			jwksCacheKey: auth,
			jwksFetch: async () => await auth.api.getJwks(),
			verifyOptions: { audience: mcpResourceOf(env.BETTER_AUTH_URL), issuer: context.baseURL, requiredClaims: ['azp'] },
		});
		const parsed = accessTokenClaimsSchema.safeParse(payload);
		return parsed.success ? success(parsed.data) : failure('unauthorized', 'The access token is not valid for this workspace.');
	} catch (thrown) {
		return failure('unauthorized', 'Invalid or expired access token.', thrown instanceof Error ? thrown : new Error('Could not verify the access token.', { cause: thrown }));
	}
}
