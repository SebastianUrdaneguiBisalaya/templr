/**
 * A workspace has exactly one owner: the owner role is never invited or
 * assigned, and the owner's role never changes through a role change.
 * Ownership is transferred instead. The workspace counts against the plan of
 * that single owner.
 *
 * @module
 */

import { parseRoles, type WorkspaceRole } from '../authorization/permissions';

/** A membership whose role is about to change: its user and its stored role. */
export interface RoleChangeTarget {
	readonly role: string;
	readonly userId: string;
}

/**
 * Why a role change is refused, or `null` when it is allowed: nobody changes
 * their own role, and the owner's role never changes.
 *
 * @param callerUserId - The user changing the role.
 * @param target - The membership whose role changes.
 */
export function roleChangeRefusal(callerUserId: string, target: RoleChangeTarget): string | null {
	if (target.userId === callerUserId) return 'You cannot change your own role.';
	if (parseRoles(target.role).includes('owner')) return "The owner's role cannot change; transfer the workspace instead.";
	return null;
}

/**
 * Why a transfer of the workspace is refused, or `null` when it is allowed:
 * only the owner transfers it, and only to another member.
 *
 * @param callerUserId - The user transferring the workspace.
 * @param callerRoles - Their roles in the workspace.
 * @param target - The member who would become the owner.
 */
export function transferRefusal(callerUserId: string, callerRoles: readonly WorkspaceRole[], target: RoleChangeTarget): string | null {
	if (!callerRoles.includes('owner')) return 'Only the owner can transfer the workspace.';
	if (target.userId === callerUserId) return 'You already own this workspace.';
	return null;
}
