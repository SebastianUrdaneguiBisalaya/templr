/**
 * The OAuth operations for MCP clients wired to the request: the user and
 * session headers from Better Auth and the page refresh of `next/cache`.
 * Server only: used by the Server Actions (`actions.ts`) and by Server
 * Components to read.
 *
 * @example
 * ```tsx
 * // A Server Component
 * const apps = await connectedAppsForRequest.list(workspaceId);
 * ```
 *
 * @module
 */

import { connectedAppOperations } from '@templr/api';
import { approveOAuthConsent, denyOAuthConsent, getOAuthConsentRequest, listConnectedApps, revokeConnectedApp } from '@templr/auth';
import { refresh } from 'next/cache';
import { currentCaller } from '../session';

/** The OAuth operations for the current request. */
export const connectedAppsForRequest = connectedAppOperations({
	currentUser: currentCaller,
	oauth: { approveOAuthConsent, denyOAuthConsent, getOAuthConsentRequest, listConnectedApps, revokeConnectedApp },
	refresh,
});
