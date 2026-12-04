'use server';

/**
 * Server Actions for workspaces, members and invitations, called from Client
 * Components. Server Components read members and invitations with
 * `workspacesForRequest` (`server.ts`). Writes refresh the current page on success.
 *
 * @module
 */

import type { ActionResult } from '@templr/api';
import type {
	AcceptedInvitation,
	AssignableRole,
	CreateWorkspaceInput,
	InviteMemberInput,
	RemovedMember,
	TransferredOwnership,
	UpdateWorkspaceInput,
	Workspace,
	WorkspaceInvitation,
} from '@templr/auth';
import { workspacesForRequest } from './server';

/** Creates a workspace owned by the signed-in user. */
export async function createWorkspaceAction(input: CreateWorkspaceInput): Promise<ActionResult<Workspace>> {
	return await workspacesForRequest.create(input);
}

/** Renames a workspace or changes its slug. Owners and admins. */
export async function updateWorkspaceAction(workspaceId: string, input: UpdateWorkspaceInput): Promise<ActionResult<Workspace>> {
	return await workspacesForRequest.update(workspaceId, input);
}

/** Changes a member's role to admin, editor or viewer. Owners and admins; nobody changes their own role nor the owner's. */
export async function updateMemberRoleAction(workspaceId: string, memberId: string, role: AssignableRole): Promise<ActionResult<AssignableRole>> {
	return await workspacesForRequest.updateMemberRole(workspaceId, memberId, role);
}

/** Transfers the workspace to another member: they become the owner and the caller an admin, within the new owner's workspaces quota. Only the owner. */
export async function transferOwnershipAction(workspaceId: string, memberId: string): Promise<ActionResult<TransferredOwnership>> {
	return await workspacesForRequest.transferOwnership(workspaceId, memberId);
}

/** Removes a member. Owners and admins; the last owner stays. */
export async function removeMemberAction(workspaceId: string, memberId: string): Promise<ActionResult<RemovedMember>> {
	return await workspacesForRequest.removeMember(workspaceId, memberId);
}

/** Invites someone by email; the invitation email is sent. Owners and admins. */
export async function inviteMemberAction(workspaceId: string, input: InviteMemberInput): Promise<ActionResult<WorkspaceInvitation>> {
	return await workspacesForRequest.invite(workspaceId, input);
}

/** Cancels a pending invitation. Owners and admins. */
export async function cancelInvitationAction(workspaceId: string, invitationId: string): Promise<ActionResult<WorkspaceInvitation>> {
	return await workspacesForRequest.cancelInvitation(workspaceId, invitationId);
}

/** Accepts an invitation addressed to the signed-in user's email. */
export async function acceptInvitationAction(invitationId: string): Promise<ActionResult<AcceptedInvitation>> {
	return await workspacesForRequest.acceptInvitation(invitationId);
}

/** Switches the active workspace of the signed-in user's session. */
export async function setActiveWorkspaceAction(workspaceId: string): Promise<ActionResult<Workspace>> {
	return await workspacesForRequest.setActive(workspaceId);
}
