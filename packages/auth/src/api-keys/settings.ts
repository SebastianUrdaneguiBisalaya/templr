/**
 * The default API rate limit of a workspace, inherited by its new keys.
 * Changing it does not change existing keys.
 *
 * @module
 */

import { recordAuditEvent, userActor } from '@templr/audit';
import { db } from '@templr/database';
import { workspaceApiSettings } from '@templr/database/schema';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { requireWorkspaceAccess } from '../authorization/workspace-access';
import { type AuthResult, attempt, failure, success } from '../errors';
import { fromSettingsColumns, type RateLimit, rateLimitDetails, rateLimitSchema, toSettingsColumns } from './rate-limit';

/**
 * Reads the default rate limit of a workspace, without checking access.
 * Callers must have authorized the workspace already.
 *
 * @param workspaceId - An authorized workspace id.
 */
export async function readWorkspaceRateLimit(workspaceId: string): Promise<AuthResult<RateLimit>> {
	const rows = await attempt('Could not read the workspace API settings.', () =>
		db
			.select({
				rateLimitEnabled: workspaceApiSettings.rateLimitEnabled,
				rateLimitMax: workspaceApiSettings.rateLimitMax,
				rateLimitWindowSeconds: workspaceApiSettings.rateLimitWindowSeconds,
			})
			.from(workspaceApiSettings)
			.where(eq(workspaceApiSettings.workspaceId, workspaceId))
			.limit(1)
	);
	return rows.ok ? success(fromSettingsColumns(rows.data[0])) : rows;
}

/**
 * The default rate limit of a workspace. Requires `apiKey:read`.
 *
 * @param userId - The session user's id; never from the client.
 * @param workspaceId - The workspace.
 */
export async function getWorkspaceRateLimit(userId: string, workspaceId: string): Promise<AuthResult<RateLimit>> {
	const access = await requireWorkspaceAccess(userId, workspaceId, { apiKey: ['read'] });
	if (!access.ok) return access;
	return await readWorkspaceRateLimit(access.data.workspaceId);
}

/**
 * Changes the default rate limit of a workspace. Requires `apiKey:update`.
 * Existing keys keep their own limit.
 *
 * @param userId - The session user's id; never from the client.
 * @param workspaceId - The workspace.
 * @param rateLimit - The new default.
 * @returns The saved default, an access error or a `validation_error`.
 */
export async function setWorkspaceRateLimit(userId: string, workspaceId: string, rateLimit: RateLimit): Promise<AuthResult<RateLimit>> {
	const access = await requireWorkspaceAccess(userId, workspaceId, { apiKey: ['update'] });
	if (!access.ok) return access;

	const parsed = rateLimitSchema.safeParse(rateLimit);
	if (!parsed.success) return failure('validation_error', z.prettifyError(parsed.error));

	const columns = toSettingsColumns(parsed.data);
	const saved = await attempt('Could not save the workspace API settings.', () =>
		db
			.insert(workspaceApiSettings)
			.values({ workspaceId: access.data.workspaceId, ...columns })
			.onConflictDoUpdate({ set: columns, target: workspaceApiSettings.workspaceId })
	);
	if (!saved.ok) return saved;
	await recordAuditEvent({
		action: 'workspace.rate_limit_changed',
		actor: userActor(userId),
		metadata: rateLimitDetails(parsed.data),
		resourceId: access.data.workspaceId,
		workspaceId: access.data.workspaceId,
	});
	return success(parsed.data);
}
