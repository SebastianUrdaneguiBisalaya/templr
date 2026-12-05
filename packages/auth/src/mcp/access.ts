/**
 * How an MCP request is authenticated and what it may do. Pure functions: no
 * database or auth access.
 *
 * A request carries either a workspace API key (Claude Code, Codex: the
 * `x-api-key` header, or `Authorization: Bearer templr_…`) or an OAuth access
 * token issued by Templr (Claude Desktop, ChatGPT: `Authorization: Bearer` or
 * `DPoP`).
 *
 * @module
 */

import { z } from 'zod';
import { API_KEY_HEADER, API_KEY_PREFIX } from '../api-keys/request';
import type { ApiKeyScope } from '../api-keys/scopes';
import { can, parseRoles, type WorkspaceRole } from '../authorization/permissions';
import { type AuthResult, failure, success } from '../errors';
import { accessOfScopes, WORKSPACE_CLAIM } from './oauth';

/** How an MCP request authenticates. */
export type McpCredentialKind = 'api_key' | 'oauth';

const AUTHORIZATION = /^(Bearer|DPoP)\s+(\S+)$/i;

/**
 * How a request authenticates, from its headers.
 *
 * @param headers - The request headers.
 * @returns `api_key` for an `x-api-key` header or a bearer token with the API
 * key prefix, `oauth` for any other bearer or DPoP token, or `null` without
 * credentials.
 */
export function credentialKindOf(headers: Headers): McpCredentialKind | null {
	if (headers.get(API_KEY_HEADER)?.trim()) return 'api_key';
	const match = AUTHORIZATION.exec(headers.get('authorization')?.trim() ?? '');
	if (!match) return null;
	const [, scheme = '', token = ''] = match;
	return scheme.toLowerCase() === 'bearer' && token.startsWith(API_KEY_PREFIX) ? 'api_key' : 'oauth';
}

/** The claims Templr reads from a verified MCP access token. */
export const accessTokenClaimsSchema = z.object({
	/** The OAuth client the token was issued to. */
	azp: z.string().min(1),
	/** The granted scopes, space-separated. */
	scope: z.string().default(''),
	/** The user who approved the client. */
	sub: z.uuid(),
	/** The workspace the user picked on the consent page. */
	[WORKSPACE_CLAIM]: z.uuid(),
});

/** The claims of a verified MCP access token. */
export type AccessTokenClaims = z.infer<typeof accessTokenClaimsSchema>;

/** What an OAuth token may do, decided by {@link decideOAuthAccess}. */
export interface OAuthAccessDecision {
	/** `write` only when the token grants it and the user's role can write templates. */
	readonly access: ApiKeyScope;
	/** The user's roles in the workspace. */
	readonly roles: readonly WorkspaceRole[];
}

/**
 * Decides what an OAuth token may do from its granted scopes and the current
 * state of the user. The role is read on every request, so a demoted user's
 * tokens lose `write` and a removed member's tokens stop working.
 *
 * @param input.scopes - The scopes granted to the token.
 * @param input.memberRole - The user's stored role in the token's workspace, or `undefined` when they are no longer a member.
 * @param input.connected - Whether the consent still exists: revoking the app deletes it.
 * @returns The access and roles, or `unauthorized` when the app was revoked, the user left the workspace or the token grants neither `read` nor `write`.
 */
export function decideOAuthAccess(input: { readonly connected: boolean; readonly memberRole: string | undefined; readonly scopes: readonly string[] }): AuthResult<OAuthAccessDecision> {
	if (!input.connected) return failure('unauthorized', 'This app was disconnected from the workspace.');
	if (input.memberRole === undefined) return failure('unauthorized', 'The user is no longer a member of the workspace.');
	const granted = accessOfScopes(input.scopes);
	if (!granted) return failure('unauthorized', 'The access token grants no access.');
	const roles = parseRoles(input.memberRole);
	return success({ access: granted === 'write' && canWriteTemplates(roles) ? 'write' : 'read', roles });
}

/**
 * Whether roles can create, update and delete templates, i.e. may give `write` access.
 *
 * @param roles - The member's roles.
 */
export function canWriteTemplates(roles: readonly WorkspaceRole[]): boolean {
	return can(roles, { template: ['create', 'update', 'delete'] });
}
