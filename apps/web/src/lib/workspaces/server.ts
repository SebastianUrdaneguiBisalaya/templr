/**
 * The workspace operations wired to the request: the caller from the Better
 * Auth session (id and session headers) and the page refresh of
 * `next/cache`. Server only: used by the Server Actions (`actions.ts`) and by
 * Server Components to read members and invitations.
 *
 * @module
 */

import { workspaceOperations } from '@templr/api';
import {
	acceptWorkspaceInvitation,
	cancelWorkspaceInvitation,
	createWorkspace,
	getWorkspaceInvitation,
	inviteWorkspaceMember,
	listUserWorkspaces,
	listWorkspaceInvitations,
	listWorkspaceMembers,
	listWorkspaceMembersPage,
	removeWorkspaceMember,
	setActiveWorkspace,
	transferWorkspaceOwnership,
	updateMemberRole,
	updateWorkspace,
} from '@templr/auth';
import { configuredQuotas } from '@templr/billing';
import { refresh } from 'next/cache';
import { currentCaller } from '../session';

/** The workspace operations for the current request. */
export const workspacesForRequest = workspaceOperations({
	currentUser: currentCaller,
	quotas: configuredQuotas,
	refresh,
	workspaces: {
		acceptWorkspaceInvitation,
		cancelWorkspaceInvitation,
		createWorkspace,
		getWorkspaceInvitation,
		inviteWorkspaceMember,
		listWorkspaceInvitations,
		listUserWorkspaces,
		listWorkspaceMembers,
		listWorkspaceMembersPage,
		removeWorkspaceMember,
		setActiveWorkspace,
		transferWorkspaceOwnership,
		updateMemberRole,
		updateWorkspace,
	},
});
