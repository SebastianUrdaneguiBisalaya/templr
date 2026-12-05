/**
 * OAuth operations of the web app for MCP clients (Claude Desktop, ChatGPT):
 * the consent page (pick a workspace and an access, approve or deny) and the
 * apps the user connected to a workspace (list, revoke). They run as the
 * signed-in user; `@templr/auth` verifies the signed OAuth query, the
 * membership and the role.
 *
 * Dependencies are injected so tests run without Next.js or a database.
 *
 * @module
 */

import type * as authPackage from '@templr/auth';
import type { ApproveOAuthConsentInput, WorkspaceCaller } from '@templr/auth';
import { z } from 'zod';
import { type SessionDeps, sessionRunners } from '../actions/run';

/** The `@templr/auth` functions the operations use. */
export type ConnectedAppsApi = Pick<typeof authPackage, 'approveOAuthConsent' | 'denyOAuthConsent' | 'getOAuthConsentRequest' | 'listConnectedApps' | 'revokeConnectedApp'>;

/** What the operations depend on. */
export interface ConnectedAppOperationsDeps extends SessionDeps<WorkspaceCaller> {
	/** The auth package. */
	readonly oauth: ConnectedAppsApi;
}

/**
 * Arguments arrive from the client and are only checked for shape here; the
 * package verifies the OAuth query, the workspace, the access and the app.
 */
const workspaceArgs = z.object({ workspaceId: z.string() });
const appArgs = workspaceArgs.extend({ clientId: z.string() });
const queryArgs = z.object({ oauthQuery: z.string() });
const approveArgs = queryArgs.extend({ access: z.string(), workspaceId: z.string() });

/**
 * Creates the connected app operations.
 *
 * @param deps - The session reader, the page refresh and the auth package.
 */
export function connectedAppOperations(deps: ConnectedAppOperationsDeps) {
	const { oauth } = deps;
	const { read, write } = sessionRunners(deps);

	return {
		/**
		 * Approves the app for a workspace with `read` or `write` access; the
		 * workspace becomes the active one. The result carries the URL that
		 * returns to the app. No refresh: the browser leaves the page.
		 */
		approve: (input: ApproveOAuthConsentInput) => read(approveArgs, input, (caller, args) => oauth.approveOAuthConsent(caller, { ...args, access: input.access })),

		/** What the consent page shows: the app and the user's workspaces with the accesses they can approve. */
		consentRequest: (oauthQuery: string) => read(queryArgs, { oauthQuery }, (caller, args) => oauth.getOAuthConsentRequest(caller, args.oauthQuery)),

		/** Denies the app. The result carries the URL that returns to the app. */
		deny: (oauthQuery: string) => read(queryArgs, { oauthQuery }, (caller, args) => oauth.denyOAuthConsent(caller, args.oauthQuery)),

		/** The apps the user connected to the workspace, most recently approved first. */
		list: (workspaceId: string) => read(workspaceArgs, { workspaceId }, (caller, args) => oauth.listConnectedApps(caller.userId, args.workspaceId)),

		/** Disconnects an app from the workspace and revokes its tokens. */
		revoke: (workspaceId: string, clientId: string) => write(appArgs, { clientId, workspaceId }, (caller, args) => oauth.revokeConnectedApp(caller.userId, args.workspaceId, args.clientId)),
	};
}

/** The connected app operations. */
export type ConnectedAppOperations = ReturnType<typeof connectedAppOperations>;
