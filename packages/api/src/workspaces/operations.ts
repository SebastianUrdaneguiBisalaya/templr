/**
 * Workspace, member and invitation operations of the web app. They run as
 * the signed-in user through `@templr/auth`, which checks membership first
 * (non-members get `not_found`) and then applies the Better Auth
 * organization rules: role permissions, a single owner per workspace (the
 * owner role is never invited or assigned) and nobody changing their own role.
 *
 * Dependencies are injected so tests run without Next.js or a database.
 *
 * @module
 */

import type * as authPackage from '@templr/auth';
import type { AssignableRole, CreateWorkspaceInput, InviteMemberInput, UpdateWorkspaceInput, WorkspaceCaller } from '@templr/auth';
import type { QuotaService } from '@templr/billing';
import { pageQuerySchema } from '@templr/database/pagination';
import { z } from 'zod';
import { withinQuota } from '../actions/quota';
import { type SessionDeps, sessionRunners } from '../actions/run';

/** The `@templr/auth` functions the operations use. */
export type WorkspacesApi = Pick<
	typeof authPackage,
	| 'acceptWorkspaceInvitation'
	| 'cancelWorkspaceInvitation'
	| 'createWorkspace'
	| 'getWorkspaceInvitation'
	| 'inviteWorkspaceMember'
	| 'listWorkspaceInvitations'
	| 'listUserWorkspaces'
	| 'listWorkspaceMembers'
	| 'listWorkspaceMembersPage'
	| 'removeWorkspaceMember'
	| 'setActiveWorkspace'
	| 'transferWorkspaceOwnership'
	| 'updateMemberRole'
	| 'updateWorkspace'
>;

/** What the operations depend on. */
export interface WorkspaceOperationsDeps extends SessionDeps<WorkspaceCaller> {
	/** The quotas of the instance; `null` without billing (nothing is limited). */
	readonly quotas: Pick<QuotaService, 'checkEditor' | 'checkTransfer' | 'checkWorkspace'> | null;
	/** The auth package. */
	readonly workspaces: WorkspacesApi;
}

/**
 * Arguments arrive from the client and are only checked for shape here; the
 * package validates names, slugs, emails, roles and ids (malformed or
 * inaccessible ids return `not_found`).
 */
const noArgs = z.object({});
const workspaceArgs = z.object({ workspaceId: z.string() });
const memberArgs = workspaceArgs.extend({ memberId: z.string() });
const invitationArgs = workspaceArgs.extend({ invitationId: z.string() });
const acceptArgs = z.object({ invitationId: z.string() });
const memberPageArgs = workspaceArgs.extend({ query: pageQuerySchema.prefault({}) });

/** `cursor` and `limit` of the members page, both optional. */
export type MemberListQueryInput = z.input<typeof pageQuerySchema>;

/**
 * Creates the workspace operations.
 *
 * @param deps - The caller reader, the page refresh and the auth package.
 */
export function workspaceOperations(deps: WorkspaceOperationsDeps) {
	const { quotas, workspaces } = deps;
	const { read, write } = sessionRunners(deps);

	/**
	 * The editors quota of the workspace, checked when a role that edits is
	 * given; viewers are never limited. `memberId` is the member whose role changes.
	 */
	const editorQuota = (caller: WorkspaceCaller, workspaceId: string, role: string, memberId?: string) =>
		quotas && role !== 'viewer' ? () => quotas.checkEditor(workspaceId, memberId === undefined ? { userId: caller.userId } : { memberId, userId: caller.userId }) : null;

	return {
		/** Accepts an invitation addressed to the caller's email. */
		acceptInvitation: (invitationId: string) => write(acceptArgs, { invitationId }, (caller, args) => workspaces.acceptWorkspaceInvitation(caller, args.invitationId)),

		/** Cancels a pending invitation. Owners and admins. */
		cancelInvitation: (workspaceId: string, invitationId: string) =>
			write(invitationArgs, { invitationId, workspaceId }, (caller, args) => workspaces.cancelWorkspaceInvitation(caller, args.workspaceId, args.invitationId)),

		/** Creates a workspace owned by the caller, within the workspaces quota of their plan. */
		create: (input: CreateWorkspaceInput) => write(noArgs, {}, caller => withinQuota(quotas ? () => quotas.checkWorkspace(caller.userId) : null, () => workspaces.createWorkspace(caller, input))),

		/** Reads an invitation addressed to the caller's email, before accepting it. */
		getInvitation: (invitationId: string) => read(acceptArgs, { invitationId }, (caller, args) => workspaces.getWorkspaceInvitation(caller, args.invitationId)),

		/** Invites someone by email with a role; the invitation email is sent. A role that edits counts towards the editors quota. Owners and admins. */
		invite: (workspaceId: string, input: InviteMemberInput) =>
			write(workspaceArgs, { workspaceId }, (caller, args) =>
				withinQuota(editorQuota(caller, args.workspaceId, input.role), () => workspaces.inviteWorkspaceMember(caller, args.workspaceId, input))
			),

		/** Lists the workspace's invitations. Owners and admins. */
		listInvitations: (workspaceId: string) => read(workspaceArgs, { workspaceId }, (caller, args) => workspaces.listWorkspaceInvitations(caller, args.workspaceId)),

		/** Lists every workspace the caller belongs to, by name, with their roles. For the workspace switcher. */
		listMine: () => read(noArgs, {}, caller => workspaces.listUserWorkspaces(caller)),

		/** Lists every member of the workspace with their profiles, e.g. to name the actors of the audit log. Any member. */
		listMembers: (workspaceId: string) => read(workspaceArgs, { workspaceId }, (caller, args) => workspaces.listWorkspaceMembers(caller, args.workspaceId)),

		/** Lists the workspace's members with their profiles one page at a time, newest first by join date. Any member. */
		listMembersPage: (workspaceId: string, query?: MemberListQueryInput) =>
			read(memberPageArgs, { query, workspaceId }, (caller, args) => workspaces.listWorkspaceMembersPage(caller, args.workspaceId, args.query)),

		/** Removes a member; the last owner cannot be removed. Owners and admins. */
		removeMember: (workspaceId: string, memberId: string) =>
			write(memberArgs, { memberId, workspaceId }, (caller, args) => workspaces.removeWorkspaceMember(caller, args.workspaceId, args.memberId)),

		/** Makes a workspace the active one of the caller's session. Any member. */
		setActive: (workspaceId: string) => write(workspaceArgs, { workspaceId }, (caller, args) => workspaces.setActiveWorkspace(caller, args.workspaceId)),

		/**
		 * Transfers the workspace to another member: they become the owner and
		 * the caller an admin. The workspace then counts against the new owner's
		 * plan, which must allow one more workspace. Only the owner.
		 */
		transferOwnership: (workspaceId: string, memberId: string) =>
			write(memberArgs, { memberId, workspaceId }, (caller, args) =>
				withinQuota(quotas ? () => quotas.checkTransfer(args.workspaceId, { memberId: args.memberId, userId: caller.userId }) : null, () =>
					workspaces.transferWorkspaceOwnership(caller, args.workspaceId, args.memberId)
				)
			),

		/** Renames the workspace or changes its slug. Owners and admins. */
		update: (workspaceId: string, input: UpdateWorkspaceInput) => write(workspaceArgs, { workspaceId }, (caller, args) => workspaces.updateWorkspace(caller, args.workspaceId, input)),

		/** Changes a member's role to admin, editor or viewer; never the caller's own nor the owner's. Making a viewer an editor counts towards the editors quota. Owners and admins. */
		updateMemberRole: (workspaceId: string, memberId: string, role: AssignableRole) =>
			write(memberArgs, { memberId, workspaceId }, (caller, args) =>
				withinQuota(editorQuota(caller, args.workspaceId, role, args.memberId), () => workspaces.updateMemberRole(caller, args.workspaceId, args.memberId, role))
			),
	};
}

/** The workspace operations. */
export type WorkspaceOperations = ReturnType<typeof workspaceOperations>;
