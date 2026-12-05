/**
 * The OAuth apps (MCP clients) a user connected to a workspace. Each member
 * sees and revokes only the apps they approved themselves.
 *
 * @module
 */

import { db } from '@templr/database';
import { oauthAccessToken, oauthClient, oauthConsent, oauthRefreshToken } from '@templr/database/schema';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';
import type { ApiKeyScope } from '../api-keys/scopes';
import { requireWorkspaceAccess } from '../authorization/workspace-access';
import { type AuthResult, attempt, failure, success } from '../errors';
import { accessOfScopes } from './oauth';

/** An app the user connected to a workspace. */
export interface ConnectedApp {
	/** What the user approved; the role still limits it. `null` when the consent grants neither. */
	readonly access: ApiKeyScope | null;
	/** The OAuth client id, used to revoke the app. */
	readonly clientId: string;
	/** When the user first approved the app in the workspace. */
	readonly connectedAt: Date;
	/** The icon URL the app registered, if any. Self-asserted by the app. */
	readonly icon: string | null;
	/** The name the app registered, if any. Self-asserted by the app. */
	readonly name: string | null;
	/** When the user last approved the app in the workspace. */
	readonly updatedAt: Date;
	/** The website the app registered, if any. Self-asserted by the app. */
	readonly uri: string | null;
}

/** A revoked app. */
export interface RevokedConnectedApp {
	/** The OAuth client id of the revoked app. */
	readonly clientId: string;
}

const clientIdSchema = z.string().min(1).max(255);

/**
 * Lists the apps the user connected to a workspace, most recently approved first.
 *
 * @param userId - The session user's id; never from the client.
 * @param workspaceId - The workspace; non-members get `not_found`.
 */
export async function listConnectedApps(userId: string, workspaceId: string): Promise<AuthResult<readonly ConnectedApp[]>> {
	const access = await requireWorkspaceAccess(userId, workspaceId, { template: ['read'] });
	if (!access.ok) return access;

	const rows = await attempt('Could not list the connected apps.', () =>
		db
			.select({
				clientId: oauthConsent.clientId,
				connectedAt: oauthConsent.createdAt,
				icon: oauthClient.icon,
				name: oauthClient.name,
				scopes: oauthConsent.scopes,
				updatedAt: oauthConsent.updatedAt,
				uri: oauthClient.uri,
			})
			.from(oauthConsent)
			.innerJoin(oauthClient, eq(oauthClient.clientId, oauthConsent.clientId))
			.where(and(eq(oauthConsent.userId, userId), eq(oauthConsent.referenceId, access.data.workspaceId)))
			.orderBy(desc(oauthConsent.updatedAt), desc(oauthConsent.id))
	);
	if (!rows.ok) return rows;
	return success(rows.data.map(({ scopes, ...app }) => ({ ...app, access: accessOfScopes(scopes) })));
}

/**
 * Disconnects an app from a workspace: deletes the user's consent and revokes
 * the tokens issued to the app for that workspace. Access tokens already
 * issued are rejected from the next request, since every request checks the
 * consent (`authenticate.ts`).
 *
 * @param userId - The session user's id; never from the client.
 * @param workspaceId - The workspace; non-members get `not_found`.
 * @param clientId - The app to disconnect; apps the user did not connect get `not_found`.
 */
export async function revokeConnectedApp(userId: string, workspaceId: string, clientId: string): Promise<AuthResult<RevokedConnectedApp>> {
	const access = await requireWorkspaceAccess(userId, workspaceId, { template: ['read'] });
	if (!access.ok) return access;
	const parsed = clientIdSchema.safeParse(clientId);
	if (!parsed.success) return failure('not_found', 'App not found.');

	const tokenFilter = { clientId: parsed.data, referenceId: access.data.workspaceId, userId };
	const revoked = await attempt('Could not disconnect the app.', () =>
		db.transaction(async tx => {
			const deleted = await tx
				.delete(oauthConsent)
				.where(and(eq(oauthConsent.clientId, tokenFilter.clientId), eq(oauthConsent.userId, userId), eq(oauthConsent.referenceId, tokenFilter.referenceId)))
				.returning({ id: oauthConsent.id });
			if (deleted.length === 0) return false;

			const now = new Date();
			await tx
				.update(oauthRefreshToken)
				.set({ revoked: now })
				.where(
					and(
						eq(oauthRefreshToken.clientId, tokenFilter.clientId),
						eq(oauthRefreshToken.userId, userId),
						eq(oauthRefreshToken.referenceId, tokenFilter.referenceId),
						isNull(oauthRefreshToken.revoked)
					)
				);
			await tx
				.update(oauthAccessToken)
				.set({ revoked: now })
				.where(
					and(
						eq(oauthAccessToken.clientId, tokenFilter.clientId),
						eq(oauthAccessToken.userId, userId),
						eq(oauthAccessToken.referenceId, tokenFilter.referenceId),
						isNull(oauthAccessToken.revoked)
					)
				);
			return true;
		})
	);
	if (!revoked.ok) return revoked;
	return revoked.data ? success({ clientId: parsed.data }) : failure('not_found', 'App not found.');
}
