/**
 * OAuth settings for MCP clients that require OAuth (Claude Desktop, ChatGPT).
 * Templr is their authorization server: the user signs in as usual, picks a
 * workspace and approves `read` or `write` access on the consent page. Pure
 * values and functions: no database or auth access.
 *
 * @module
 */

import type { ApiKeyScope } from '../api-keys/scopes';

/** The path of the MCP server, the protected resource the tokens are issued for. */
export const MCP_PATH = '/api/mcp';

/** The page where the user signs in when a client starts the OAuth flow; the signed OAuth query travels in its URL. */
export const OAUTH_LOGIN_PAGE = '/auth/sign-in';

/** The page where the user picks the workspace and the access, and approves the client. */
export const OAUTH_CONSENT_PAGE = '/oauth/consent';

/** The access scopes a client can request, the same as the API key scopes. */
export const MCP_SCOPES = ['read', 'write'] as const satisfies readonly ApiKeyScope[];

/** Every scope of the authorization server: the identity scopes, refresh tokens and {@link MCP_SCOPES}. */
export const OAUTH_SCOPES = ['openid', 'profile', 'email', 'offline_access', ...MCP_SCOPES];

/** The access token claim that carries the id of the workspace the user approved. */
export const WORKSPACE_CLAIM = 'workspace_id';

/**
 * The canonical URL of the MCP server, used as the token audience (RFC 8707).
 *
 * @param baseUrl - The public base URL of the app, e.g. `https://app.templr.dev`.
 */
export function mcpResourceOf(baseUrl: string): string {
	return new URL(MCP_PATH, baseUrl).toString();
}

/**
 * The URL of the MCP server's protected resource metadata (RFC 9728), which
 * a `401` points MCP clients to so they can find where to authorize.
 *
 * @param baseUrl - The public base URL of the app, e.g. `https://app.templr.dev`.
 */
export function mcpResourceMetadataUrlOf(baseUrl: string): string {
	return new URL(`/.well-known/oauth-protected-resource${MCP_PATH}`, baseUrl).toString();
}

/**
 * The access that a set of granted scopes gives: `write` includes reading.
 *
 * @param scopes - The scopes of the token or the consent.
 * @returns `write`, `read`, or `null` when neither was granted.
 */
export function accessOfScopes(scopes: readonly string[]): ApiKeyScope | null {
	if (scopes.includes('write')) return 'write';
	if (scopes.includes('read')) return 'read';
	return null;
}

/**
 * The accesses the user can approve for a request: `write` only when the
 * client requested it and the user's role can write, `read` only when the
 * client requested it (a consent can only narrow the requested scopes).
 *
 * @param requested - The scopes the client requested.
 * @param canWrite - Whether the user's role in the workspace can write templates.
 */
export function approvableAccesses(requested: readonly string[], canWrite: boolean): ApiKeyScope[] {
	return MCP_SCOPES.filter(scope => requested.includes(scope) && (scope === 'read' || canWrite));
}

/**
 * The scopes to store in a consent when the user approves `access`: the
 * requested scopes, without `write` when the user picked `read`. Identity and
 * refresh scopes are kept as requested.
 *
 * @param requested - The scopes the client requested.
 * @param access - The access the user approved, one of {@link approvableAccesses}.
 */
export function scopesForAccess(requested: readonly string[], access: ApiKeyScope): string[] {
	return access === 'write' ? [...requested] : requested.filter(scope => scope !== 'write');
}
