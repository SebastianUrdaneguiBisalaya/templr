'use server';

/**
 * Server Actions for MCP clients connected with OAuth, called from Client
 * Components: approve or deny a client on the consent page, and disconnect
 * the apps the user connected to a workspace. Server Components read with
 * `connectedAppsForRequest` (`server.ts`).
 *
 * @module
 */

import type { ActionResult } from '@templr/api';
import type { ApproveOAuthConsentInput, OAuthConsentRedirect, RevokedConnectedApp } from '@templr/auth';
import { connectedAppsForRequest } from './server';

/** Approves the client for a workspace; the result carries the URL that returns to the client. */
export async function approveOAuthConsentAction(input: ApproveOAuthConsentInput): Promise<ActionResult<OAuthConsentRedirect>> {
	return await connectedAppsForRequest.approve(input);
}

/** Denies the client; the result carries the URL that returns to the client. */
export async function denyOAuthConsentAction(oauthQuery: string): Promise<ActionResult<OAuthConsentRedirect>> {
	return await connectedAppsForRequest.deny(oauthQuery);
}

/** Disconnects an app from the workspace and revokes its tokens. */
export async function revokeConnectedAppAction(workspaceId: string, clientId: string): Promise<ActionResult<RevokedConnectedApp>> {
	return await connectedAppsForRequest.revoke(workspaceId, clientId);
}
