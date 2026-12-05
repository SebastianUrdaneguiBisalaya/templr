/**
 * The consent page of the OAuth flow: the user picks one of their workspaces
 * and `read` or `write` access, then approves or denies the MCP client.
 *
 * The page receives the signed OAuth query of the authorization request in
 * its URL; every function here verifies its signature and expiration first.
 *
 * @module
 */

import { verifyOAuthQueryParams } from '@better-auth/oauth-provider';
import { db } from '@templr/database';
import { oauthClient } from '@templr/database/schema';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { type ApiKeyScope, apiKeyScopeSchema } from '../api-keys/scopes';
import { auth } from '../authentication/auth';
import { type AuthResult, attempt, failure, success } from '../errors';
import type { WorkspaceCaller } from '../workspaces/manage';
import { listUserWorkspaces, setActiveWorkspace } from '../workspaces/switch';
import { canWriteTemplates } from './access';
import { approvableAccesses, scopesForAccess } from './oauth';

/** The app asking for access, as it registered itself: names and links are self-asserted. */
export interface ConsentClient {
	readonly clientId: string;
	readonly icon: string | null;
	readonly name: string | null;
	readonly uri: string | null;
}

/** A workspace the user can connect the app to. */
export interface ConsentWorkspace {
	/** The accesses the user can approve in it: `write` only for roles that can write templates. Empty when the app requested neither. */
	readonly accesses: readonly ApiKeyScope[];
	readonly id: string;
	readonly name: string;
}

/** What the consent page shows. */
export interface OAuthConsentRequest {
	readonly client: ConsentClient;
	/** The user's workspaces, by name. */
	readonly workspaces: readonly ConsentWorkspace[];
}

/** Where the browser goes next: back to the app, with a code or an `access_denied` error. */
export interface OAuthConsentRedirect {
	readonly url: string;
}

/** The approval of the consent page. */
export const approveOAuthConsentInputSchema = z.object({
	access: apiKeyScopeSchema,
	oauthQuery: z.string().min(1).max(8192),
	workspaceId: z.string(),
});

/** The input of {@link approveOAuthConsent}. */
export type ApproveOAuthConsentInput = z.infer<typeof approveOAuthConsentInputSchema>;

const oauthQuerySchema = z.string().min(1).max(8192);
const redirectSchema = z.object({ url: z.string().min(1) });

/** The client and scopes of a signed OAuth query, or `validation_error` when it is tampered with or expired. */
async function readSignedQuery(oauthQuery: string): Promise<AuthResult<{ readonly clientId: string; readonly scopes: readonly string[] }>> {
	const parsed = oauthQuerySchema.safeParse(oauthQuery);
	if (!parsed.success) return failure('validation_error', 'The authorization request is invalid or expired.');
	const context = await auth.$context;
	const valid = await verifyOAuthQueryParams(parsed.data, context.secret).catch(() => false);
	if (!valid) return failure('validation_error', 'The authorization request is invalid or expired.');

	const params = new URLSearchParams(parsed.data);
	const clientId = params.get('client_id');
	if (!clientId) return failure('validation_error', 'The authorization request is invalid or expired.');
	return success({ clientId, scopes: (params.get('scope') ?? '').split(' ').filter(Boolean) });
}

/**
 * What the consent page shows: the app and the user's workspaces with the
 * accesses they can approve in each.
 *
 * @param caller - The signed-in user.
 * @param oauthQuery - The query of the consent page URL, without `?`.
 */
export async function getOAuthConsentRequest(caller: WorkspaceCaller, oauthQuery: string): Promise<AuthResult<OAuthConsentRequest>> {
	const request = await readConsentRequest(caller, oauthQuery);
	if (!request.ok) return request;
	const { client, workspaces } = request.data;
	return success({ client, workspaces });
}

/** The consent request with the scopes the app requested. */
async function readConsentRequest(caller: WorkspaceCaller, oauthQuery: string): Promise<AuthResult<OAuthConsentRequest & { readonly scopes: readonly string[] }>> {
	const query = await readSignedQuery(oauthQuery);
	if (!query.ok) return query;

	const clients = await attempt('Could not read the app.', () =>
		db
			.select({ clientId: oauthClient.clientId, icon: oauthClient.icon, name: oauthClient.name, uri: oauthClient.uri })
			.from(oauthClient)
			.where(and(eq(oauthClient.clientId, query.data.clientId), eq(oauthClient.disabled, false)))
			.limit(1)
	);
	if (!clients.ok) return clients;
	const client = clients.data[0];
	if (!client) return failure('not_found', 'App not found.');

	const workspaces = await listUserWorkspaces(caller);
	if (!workspaces.ok) return workspaces;
	return success({
		client,
		scopes: query.data.scopes,
		workspaces: workspaces.data.map(({ id, name, roles }) => ({ accesses: approvableAccesses(query.data.scopes, canWriteTemplates(roles)), id, name })),
	});
}

/**
 * Approves the app for a workspace. The workspace becomes the active one of
 * the session, since the consent and the tokens are stored for it, then the
 * consent is recorded with the requested scopes, without `write` when the
 * user picked `read`.
 *
 * @param caller - The signed-in user.
 * @param input - The signed OAuth query, the workspace and the access.
 * @returns The URL that sends the authorization code back to the app.
 */
export async function approveOAuthConsent(caller: WorkspaceCaller, input: ApproveOAuthConsentInput): Promise<AuthResult<OAuthConsentRedirect>> {
	const parsed = approveOAuthConsentInputSchema.safeParse(input);
	if (!parsed.success) return failure('validation_error', 'Pick a workspace and an access.');
	const { access, oauthQuery, workspaceId } = parsed.data;

	const request = await readConsentRequest(caller, oauthQuery);
	if (!request.ok) return request;
	const workspace = request.data.workspaces.find(candidate => candidate.id === workspaceId);
	if (!workspace) return failure('not_found', 'Workspace not found.');
	if (!workspace.accesses.includes(access)) return failure('forbidden', 'You cannot give this access in this workspace.');

	const active = await setActiveWorkspace(caller, workspace.id);
	if (!active.ok) return active;

	return await consent(caller, { accept: true, oauth_query: oauthQuery, scope: scopesForAccess(request.data.scopes, access).join(' ') });
}

/**
 * Denies the app: nothing is stored.
 *
 * @param caller - The signed-in user.
 * @param oauthQuery - The query of the consent page URL, without `?`.
 * @returns The URL that sends an `access_denied` error back to the app.
 */
export async function denyOAuthConsent(caller: WorkspaceCaller, oauthQuery: string): Promise<AuthResult<OAuthConsentRedirect>> {
	const query = await readSignedQuery(oauthQuery);
	if (!query.ok) return query;
	return await consent(caller, { accept: false, oauth_query: oauthQuery });
}

/**
 * Calls the Better Auth consent endpoint, which resumes the authorization and
 * answers with the next URL. The session is read from the database, not from
 * the cookie cache of the request, which still holds the active workspace
 * from before {@link approveOAuthConsent} switched it: the consent and the
 * tokens are stored for the session's active workspace.
 */
async function consent(caller: WorkspaceCaller, body: { readonly accept: boolean; readonly oauth_query: string; readonly scope?: string }): Promise<AuthResult<OAuthConsentRedirect>> {
	try {
		const result = redirectSchema.safeParse(await auth.api.oauth2Consent({ body: { ...body }, headers: caller.headers, query: { disableCookieCache: true } }));
		return result.success ? success({ url: result.data.url }) : failure('validation_error', 'The authorization request is invalid or expired.');
	} catch (thrown) {
		return failure('validation_error', 'The authorization request is invalid or expired.', thrown instanceof Error ? thrown : new Error('Could not record the consent.', { cause: thrown }));
	}
}
