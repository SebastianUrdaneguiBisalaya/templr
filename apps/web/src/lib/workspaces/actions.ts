'use server';

/**
 * Server Actions for workspaces, members and invitations, called from Client
 * Components. Server Components read members and invitations with
 * `workspacesForRequest` (`server.ts`). Writes refresh the current page on success.
 *
 * @module
 */

import type { AcceptedInvitation, CreateWorkspaceInput, InviteMemberInput, RemovedMember, UpdateWorkspaceInput, Workspace, WorkspaceInvitation, WorkspaceRole } from '@templr/auth';
import type { ActionResult } from '../actions/result';
import { workspacesForRequest } from './server';

/** Creates a workspace owned by the signed-in user. */
export async function createWorkspaceAction(input: CreateWorkspaceInput): Promise<ActionResult<Workspace>> {
	return await workspacesForRequest.create(input);
}

/** Renames a workspace or changes its slug. Owners and admins. */
export async function updateWorkspaceAction(workspaceId: string, input: UpdateWorkspaceInput): Promise<ActionResult<Workspace>> {
	return await workspacesForRequest.update(workspaceId, input);
}

/** Changes a member's role. Owners and admins; nobody changes their own role. */
export async function updateMemberRoleAction(workspaceId: string, memberId: string, role: WorkspaceRole): Promise<ActionResult<WorkspaceRole>> {
	return await workspacesForRequest.updateMemberRole(workspaceId, memberId, role);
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
