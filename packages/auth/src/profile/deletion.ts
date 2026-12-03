/**
 * The rule that decides whether a user can delete their account, without
 * the database, so it can be tested on its own.
 *
 * @module
 */

import { parseRoles } from '../authorization/permissions';

/** A membership of a workspace, as {@link workspacesBlockingDeletion} needs it. */
export interface WorkspaceMembership {
	readonly organizationId: string;
	readonly role: string;
	readonly userId: string;
}

/**
 * The workspaces that keep a user from deleting their account: those where
 * they are the only owner and there are other members.
 *
 * @param userId - The user who deletes their account.
 * @param memberships - Every membership of every workspace the user belongs to.
 * @returns The ids of those workspaces.
 */
export function workspacesBlockingDeletion(userId: string, memberships: readonly WorkspaceMembership[]): string[] {
	const byWorkspace = new Map<string, WorkspaceMembership[]>();
	for (const membership of memberships) byWorkspace.set(membership.organizationId, [...(byWorkspace.get(membership.organizationId) ?? []), membership]);
	const blocking: string[] = [];
	for (const [workspaceId, members] of byWorkspace) {
		const owners = members.filter(membership => parseRoles(membership.role).includes('owner'));
		const onlyOwner = owners.length > 0 && owners.every(owner => owner.userId === userId);
		const othersRemain = members.some(membership => membership.userId !== userId);
		if (onlyOwner && othersRemain) blocking.push(workspaceId);
	}
	return blocking;
}
