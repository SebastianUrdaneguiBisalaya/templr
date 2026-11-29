/**
 * Workspace access checks. Call {@link requireWorkspaceAccess} first in every
 * route that touches workspace data, then filter every query by `workspaceId`.
 *
 * @module
 */

import { db } from '@templr/database';
import { member } from '@templr/database/schema';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { type AuthResult, attempt, failure, success } from '../errors';
import { can, parseRoles, type WorkspacePermission, type WorkspaceRole } from './permissions';

const workspaceIdSchema = z.uuid();

/** A granted workspace access. */
export interface WorkspaceAccess {
	/** The caller's roles in the workspace. */
	readonly roles: readonly WorkspaceRole[];
	/** The authenticated user. */
	readonly userId: string;
	/** The workspace, safe to use as a query filter. */
	readonly workspaceId: string;
}

/**
 * Decides the access of a member from their raw role. Pure, so it can be
 * tested without a database.
 *
 * @param memberRole - The member's `role` column, or `undefined` when the user is not a member.
 * @param permission - The actions to authorize.
 * @returns The member's roles, `not_found` for non-members or `forbidden` when no role grants the permission.
 */
export function decideAccess(memberRole: string | undefined, permission: WorkspacePermission): AuthResult<readonly WorkspaceRole[]> {
	if (memberRole === undefined) return failure('not_found', 'Workspace not found.');
	const roles = parseRoles(memberRole);
	if (!can(roles, permission)) return failure('forbidden', 'You do not have permission to do this.');
	return success(roles);
}

/**
 * Checks that a user may perform an action in a workspace.
 *
 * Users who are not members, invalid ids and missing workspaces all return
 * `not_found`, so a workspace's existence is never revealed. Members whose
 * role lacks the permission get `forbidden`.
 *
 * @param userId - The session user's id, from `requireSession`; never from the client.
 * @param workspaceId - The workspace from the request.
 * @param permission - The actions to authorize.
 * @returns The granted access, or an `AuthError`.
 *
 * @example
 * ```ts
 * const access = await requireWorkspaceAccess(session.data.user.id, params.workspaceId, { template: ['update'] });
 * if (!access.ok) return toResponse(access.error); // 404 / 403
 * ```
 */
export async function requireWorkspaceAccess(userId: string, workspaceId: string, permission: WorkspacePermission): Promise<AuthResult<WorkspaceAccess>> {
	const parsed = workspaceIdSchema.safeParse(workspaceId);
	if (!parsed.success) return failure('not_found', 'Workspace not found.');

	const rows = await attempt('Could not check workspace access.', () =>
		db
			.select({ role: member.role })
			.from(member)
			.where(and(eq(member.organizationId, parsed.data), eq(member.userId, userId)))
			.limit(1)
	);
	if (!rows.ok) return rows;

	const access = decideAccess(rows.data[0]?.role, permission);
	if (!access.ok) return access;
	return success({ roles: access.data, userId, workspaceId: parsed.data });
}
