/**
 * The signed-in user's workspaces and the active one, for the workspace
 * switcher. The active workspace is stored in the Better Auth session
 * (`session.activeOrganizationId`).
 *
 * @module
 */

import { db } from '@templr/database';
import { member, organization } from '@templr/database/schema';
import { asc, eq } from 'drizzle-orm';
import { auth } from '../authentication/auth';
import { requireWorkspaceAccess } from '../authorization/workspace-access';
import { type AuthResult, attempt, failure, success } from '../errors';
import { fromApiError } from './errors';
import type { Workspace, WorkspaceCaller } from './manage';
import { toUserWorkspace, type UserWorkspace } from './schemas';

/**
 * Lists every workspace the signed-in user belongs to, by name, with their roles.
 *
 * @param caller - The signed-in user.
 */
export async function listUserWorkspaces(caller: WorkspaceCaller): Promise<AuthResult<readonly UserWorkspace[]>> {
	const rows = await attempt('Could not list the workspaces.', () =>
		db
			.select({ createdAt: organization.createdAt, id: organization.id, name: organization.name, role: member.role, slug: organization.slug })
			.from(member)
			.innerJoin(organization, eq(organization.id, member.organizationId))
			.where(eq(member.userId, caller.userId))
			.orderBy(asc(organization.name), asc(organization.id))
	);
	return rows.ok ? success(rows.data.map(toUserWorkspace)) : rows;
}

/**
 * Makes a workspace the active one of the caller's session. Workspaces the
 * caller does not belong to return `not_found`.
 *
 * @param caller - The signed-in user.
 * @param workspaceId - The workspace to switch to.
 */
export async function setActiveWorkspace(caller: WorkspaceCaller, workspaceId: string): Promise<AuthResult<Workspace>> {
	// Every role can read templates, so this only checks membership.
	const access = await requireWorkspaceAccess(caller.userId, workspaceId, { template: ['read'] });
	if (!access.ok) return access;

	try {
		const active = await auth.api.setActiveOrganization({ body: { organizationId: access.data.workspaceId }, headers: caller.headers });
		if (!active) return failure('not_found', 'Workspace not found.');
		const { createdAt, id, name, slug } = active;
		return success({ createdAt, id, name, slug });
	} catch (thrown) {
		return fromApiError(thrown, 'Could not switch the workspace.');
	}
}
