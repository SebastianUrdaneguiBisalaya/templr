/**
 * The OAuth discovery documents MCP clients read before connecting. Better
 * Auth serves its endpoints under `/api/auth`, but clients look for these at
 * the root of the app, so `apps/web` mounts the handlers there:
 *
 * - `/.well-known/oauth-protected-resource/api/mcp` (RFC 9728): the MCP
 *   server, its scopes and its authorization server.
 * - `/.well-known/oauth-authorization-server/api/auth` (RFC 8414) and
 *   `/.well-known/openid-configuration/api/auth`: the authorization, token
 *   and registration endpoints.
 *
 * The `/api/auth/.well-known/…` forms are served by the Better Auth route itself.
 *
 * @module
 */

import { oauthProviderOpenIdConfigMetadata } from '@better-auth/oauth-provider';
import { auth } from '../authentication/auth';
import { env } from '../authentication/env';
import { mcpResourceMetadataUrlOf, mcpResourceOf } from './oauth';

/** The URL of this instance's MCP server, the one users give their AI client. */
export const MCP_SERVER_URL: string = mcpResourceOf(env.BETTER_AUTH_URL);

/** The URL of the MCP server's protected resource metadata, for the `WWW-Authenticate` header of a `401`. */
export const MCP_RESOURCE_METADATA_URL: string = mcpResourceMetadataUrlOf(env.BETTER_AUTH_URL);

/**
 * Serves the protected resource metadata (RFC 9728) and the authorization
 * server metadata (RFC 8414): the OAuth plugins answer them from the request
 * path before routing, and any other path gets a 404.
 *
 * @param request - A `GET` or `HEAD` to one of the documents.
 */
export async function oauthDiscovery(request: Request): Promise<Response> {
	return await auth.handler(request);
}

/** Serves the OpenID Connect discovery document at the root form of the path. */
export const openIdConfiguration: (request: Request) => Promise<Response> = oauthProviderOpenIdConfigMetadata(auth);
