/**
 * Workspaces, members and invitations, on top of the Better Auth
 * organization plugin. Every operation runs as the signed-in user: the
 * Better Auth endpoints are called with their session headers, so its
 * permission checks and its owner rules apply (only owners may grant or
 * change the owner role, and the last owner can never be removed, demoted
 * or leave). Before that, workspace-scoped operations check membership, so
 * non-members always get `not_found`.
 *
 * @module
 */

import { recordAuditEvent, userActor } from '@templr/audit';
import { db } from '@templr/database';
import { member as memberTable } from '@templr/database/schema';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { auth } from '../authentication/auth';
import { parseRoles, type WorkspacePermission, type WorkspaceRole } from '../authorization/permissions';
import { requireWorkspaceAccess } from '../authorization/workspace-access';
import { type AuthResult, attempt, failure, success } from '../errors';
import { fromApiError } from './errors';
import {
	type AssignableRole,
	assignableRoleSchema,
	type CreateWorkspaceInput,
	createWorkspaceInputSchema,
	type InviteMemberInput,
	inviteMemberInputSchema,
	slugFor,
	type UpdateWorkspaceInput,
	updateWorkspaceInputSchema,
} from './schemas';
import { type RoleChangeTarget, roleChangeRefusal, transferRefusal } from './single-owner';

/** The signed-in user: their id and the request headers that carry their session. */
export interface WorkspaceCaller {
	readonly headers: Headers;
	readonly userId: string;
}

/** A workspace. */
export interface Workspace {
	readonly createdAt: Date;
	readonly id: string;
	readonly name: string;
	readonly slug: string;
}

/** A member of a workspace with their user's profile. */
export interface WorkspaceMember {
	readonly createdAt: Date;
	readonly email: string;
	/** The membership id, used to change the role or remove the member. */
	readonly id: string;
	readonly image: string | null;
	readonly name: string;
	readonly role: string;
	readonly userId: string;
}

/** An invitation to join a workspace. */
export interface WorkspaceInvitation {
	readonly email: string;
	readonly expiresAt: Date;
	readonly id: string;
	readonly inviterId: string;
	readonly role: string | null;
	readonly status: string;
	readonly workspaceId: string;
}

/** Every role can read templates, so this permission only checks membership. */
const MEMBERSHIP: WorkspacePermission = { template: ['read'] };

const idSchema = z.uuid();

/** Validates input with `schema`, returning a `validation_error` with every problem. */
function parse<S extends z.ZodType>(schema: S, input: z.input<S>): AuthResult<z.output<S>> {
	const parsed = schema.safeParse(input);
	return parsed.success ? success(parsed.data) : failure('validation_error', z.prettifyError(parsed.error));
}

/** Calls a Better Auth endpoint, converting what it throws into an `AuthError`. */
async function call<T>(message: string, endpoint: () => Promise<T>): Promise<AuthResult<T>> {
	try {
		return success(await endpoint());
	} catch (thrown) {
		return fromApiError(thrown, message);
	}
}

/**
 * Creates a workspace with the caller as its owner. The slug is derived from
 * the name when not given.
 *
 * @param caller - The signed-in user.
 * @param input - The name and, optionally, the slug.
 */
export async function createWorkspace(caller: WorkspaceCaller, input: CreateWorkspaceInput): Promise<AuthResult<Workspace>> {
	const parsed = parse(createWorkspaceInputSchema, input);
	if (!parsed.ok) return parsed;

	const created = await call('Could not create the workspace.', () =>
		auth.api.createOrganization({ body: { name: parsed.data.name, slug: parsed.data.slug ?? slugFor(parsed.data.name) }, headers: caller.headers })
	);
	if (!created.ok) return created;
	if (!created.data) return failure('database_error', 'Could not create the workspace.');
	const { createdAt, id, name, slug } = created.data;
	return success({ createdAt, id, name, slug });
}

/**
 * Renames a workspace or changes its slug. Requires `organization:update` (owners and admins).
 *
 * @param caller - The signed-in user.
 * @param workspaceId - The workspace.
 * @param input - The new name, slug or both.
 */
export async function updateWorkspace(caller: WorkspaceCaller, workspaceId: string, input: UpdateWorkspaceInput): Promise<AuthResult<Workspace>> {
	const access = await requireWorkspaceAccess(caller.userId, workspaceId, { organization: ['update'] });
	if (!access.ok) return access;
	const parsed = parse(updateWorkspaceInputSchema, input);
	if (!parsed.ok) return parsed;

	const updated = await call('Could not update the workspace.', () => auth.api.updateOrganization({ body: { data: parsed.data, organizationId: access.data.workspaceId }, headers: caller.headers }));
	if (!updated.ok) return updated;
	if (!updated.data) return failure('not_found', 'Workspace not found.');
	const { createdAt, id, name, slug } = updated.data;
	return success({ createdAt, id, name, slug });
}

/**
 * Lists the members of a workspace with their profiles. Any member may list them.
 *
 * @param caller - The signed-in user.
 * @param workspaceId - The workspace.
 */
export async function listWorkspaceMembers(caller: WorkspaceCaller, workspaceId: string): Promise<AuthResult<readonly WorkspaceMember[]>> {
	const access = await requireWorkspaceAccess(caller.userId, workspaceId, MEMBERSHIP);
	if (!access.ok) return access;

	const listed = await call('Could not list the members.', () => auth.api.listMembers({ headers: caller.headers, query: { organizationId: access.data.workspaceId } }));
	if (!listed.ok) return listed;
	return success(listed.data.members.map(({ createdAt, id, role, user, userId }) => ({ createdAt, email: user.email, id, image: user.image ?? null, name: user.name, role, userId })));
}

/**
 * Reads the user and the role of a membership of the workspace, or `not_found`.
 *
 * @param workspaceId - An authorized workspace.
 * @param memberId - The membership id from the client.
 */
async function memberTarget(workspaceId: string, memberId: string): Promise<AuthResult<RoleChangeTarget>> {
	const id = idSchema.safeParse(memberId);
	if (!id.success) return failure('not_found', 'Member not found.');
	const rows = await attempt('Could not read the member.', () =>
		db
			.select({ role: memberTable.role, userId: memberTable.userId })
			.from(memberTable)
			.where(and(eq(memberTable.id, id.data), eq(memberTable.organizationId, workspaceId)))
			.limit(1)
	);
	if (!rows.ok) return rows;
	const row = rows.data[0];
	return row ? success(row) : failure('not_found', 'Member not found.');
}

/**
 * Changes the role of a member. Requires `member:update` (owners and admins).
 * Nobody can change their own role. A workspace has a single owner: the
 * owner role is never assigned and the owner's role never changes here;
 * ownership is transferred instead.
 *
 * @param caller - The signed-in user.
 * @param workspaceId - The workspace.
 * @param memberId - The membership to change.
 * @param role - The new role.
 */
export async function updateMemberRole(caller: WorkspaceCaller, workspaceId: string, memberId: string, role: AssignableRole): Promise<AuthResult<AssignableRole>> {
	const access = await requireWorkspaceAccess(caller.userId, workspaceId, { member: ['update'] });
	if (!access.ok) return access;
	const parsedRole = parse(assignableRoleSchema, role);
	if (!parsedRole.ok) return parsedRole;

	const target = await memberTarget(access.data.workspaceId, memberId);
	if (!target.ok) return target;
	const refusal = roleChangeRefusal(caller.userId, target.data);
	if (refusal !== null) return failure('forbidden', refusal);

	const updated = await call('Could not change the role.', () =>
		auth.api.updateMemberRole({ body: { memberId, organizationId: access.data.workspaceId, role: parsedRole.data }, headers: caller.headers })
	);
	if (!updated.ok) return updated;
	await recordAuditEvent({
		action: 'member.role_changed',
		actor: userActor(caller.userId),
		metadata: { role: parsedRole.data, userId: target.data.userId },
		resourceId: memberId,
		workspaceId: access.data.workspaceId,
	});
	return success(parsedRole.data);
}

/** A completed transfer: the new owner and the previous one, now an admin. */
export interface TransferredOwnership {
	/** The membership that became the owner. */
	readonly memberId: string;
	/** The user who is now the owner. */
	readonly ownerUserId: string;
	/** The user who was the owner and is now an admin. */
	readonly previousOwnerUserId: string;
}

/**
 * Transfers the workspace to another member: they become its owner and the
 * caller becomes an admin, in one transaction. Only the owner can do it.
 * From then on the workspace counts against the new owner's plan; the quota
 * check runs before, in `@templr/api`.
 *
 * @param caller - The signed-in user, the current owner.
 * @param workspaceId - The workspace.
 * @param memberId - The membership that becomes the owner.
 */
export async function transferWorkspaceOwnership(caller: WorkspaceCaller, workspaceId: string, memberId: string): Promise<AuthResult<TransferredOwnership>> {
	const access = await requireWorkspaceAccess(caller.userId, workspaceId, { member: ['update'] });
	if (!access.ok) return access;

	const target = await memberTarget(access.data.workspaceId, memberId);
	if (!target.ok) return target;
	const refusal = transferRefusal(caller.userId, access.data.roles, target.data);
	if (refusal !== null) return failure('forbidden', refusal);

	const workspace = access.data.workspaceId;
	const transferred = await attempt('Could not transfer the workspace.', () =>
		db.transaction(async tx => {
			await tx
				.update(memberTable)
				.set({ role: 'owner' })
				.where(and(eq(memberTable.id, memberId), eq(memberTable.organizationId, workspace)));
			await tx
				.update(memberTable)
				.set({ role: 'admin' })
				.where(and(eq(memberTable.organizationId, workspace), eq(memberTable.userId, caller.userId)));
		})
	);
	if (!transferred.ok) return transferred;
	await recordAuditEvent({
		action: 'workspace.ownership_transferred',
		actor: userActor(caller.userId),
		metadata: { previousOwnerId: caller.userId, userId: target.data.userId },
		resourceId: workspace,
		workspaceId: workspace,
	});
	return success({ memberId, ownerUserId: target.data.userId, previousOwnerUserId: caller.userId });
}

/** The id of a removed membership. */
export interface RemovedMember {
	readonly id: string;
}

/**
 * Removes a member from a workspace. Requires `member:delete` (owners and
 * admins). The last owner cannot be removed.
 *
 * @param caller - The signed-in user.
 * @param workspaceId - The workspace.
 * @param memberId - The membership to remove.
 */
export async function removeWorkspaceMember(caller: WorkspaceCaller, workspaceId: string, memberId: string): Promise<AuthResult<RemovedMember>> {
	const access = await requireWorkspaceAccess(caller.userId, workspaceId, { member: ['delete'] });
	if (!access.ok) return access;

	const target = await memberTarget(access.data.workspaceId, memberId);
	if (!target.ok) return target;

	const removed = await call('Could not remove the member.', () => auth.api.removeMember({ body: { memberIdOrEmail: memberId, organizationId: access.data.workspaceId }, headers: caller.headers }));
	if (!removed.ok) return removed;
	await recordAuditEvent({ action: 'member.removed', actor: userActor(caller.userId), metadata: { userId: target.data.userId }, resourceId: memberId, workspaceId: access.data.workspaceId });
	return success({ id: memberId });
}

/** Maps a Better Auth invitation. */
function toInvitation(invitation: { email: string; expiresAt: Date; id: string; inviterId: string; organizationId: string; role: string | null; status: string }): WorkspaceInvitation {
	const { email, expiresAt, id, inviterId, organizationId, role, status } = invitation;
	return { email, expiresAt, id, inviterId, role, status, workspaceId: organizationId };
}

/**
 * Invites someone by email as an admin, editor or viewer. Requires
 * `invitation:create` (owners and admins); nobody is invited as an owner. The invitation email is sent
 * through `@templr/mailing`.
 *
 * @param caller - The signed-in user.
 * @param workspaceId - The workspace.
 * @param input - The email and the role they will get.
 */
export async function inviteWorkspaceMember(caller: WorkspaceCaller, workspaceId: string, input: InviteMemberInput): Promise<AuthResult<WorkspaceInvitation>> {
	const access = await requireWorkspaceAccess(caller.userId, workspaceId, { invitation: ['create'] });
	if (!access.ok) return access;
	const parsed = parse(inviteMemberInputSchema, input);
	if (!parsed.ok) return parsed;

	const invited = await call('Could not send the invitation.', () =>
		auth.api.createInvitation({ body: { email: parsed.data.email, organizationId: access.data.workspaceId, role: parsed.data.role }, headers: caller.headers })
	);
	if (!invited.ok) return invited;
	await recordAuditEvent({
		action: 'invitation.sent',
		actor: userActor(caller.userId),
		metadata: { email: parsed.data.email, role: parsed.data.role },
		resourceId: invited.data.id,
		workspaceId: access.data.workspaceId,
	});
	return success(toInvitation(invited.data));
}

/**
 * Lists the invitations of a workspace. Requires `invitation:create` (owners and admins).
 *
 * @param caller - The signed-in user.
 * @param workspaceId - The workspace.
 */
export async function listWorkspaceInvitations(caller: WorkspaceCaller, workspaceId: string): Promise<AuthResult<readonly WorkspaceInvitation[]>> {
	const access = await requireWorkspaceAccess(caller.userId, workspaceId, { invitation: ['create'] });
	if (!access.ok) return access;

	const listed = await call('Could not list the invitations.', () => auth.api.listInvitations({ headers: caller.headers, query: { organizationId: access.data.workspaceId } }));
	return listed.ok ? success(listed.data.map(toInvitation)) : listed;
}

/**
 * Cancels a pending invitation of a workspace. Requires `invitation:cancel` (owners and admins).
 *
 * @param caller - The signed-in user.
 * @param workspaceId - The workspace.
 * @param invitationId - The invitation.
 */
export async function cancelWorkspaceInvitation(caller: WorkspaceCaller, workspaceId: string, invitationId: string): Promise<AuthResult<WorkspaceInvitation>> {
	const access = await requireWorkspaceAccess(caller.userId, workspaceId, { invitation: ['cancel'] });
	if (!access.ok) return access;
	if (!idSchema.safeParse(invitationId).success) return failure('not_found', 'Invitation not found.');

	const canceled = await call('Could not cancel the invitation.', () => auth.api.cancelInvitation({ body: { invitationId }, headers: caller.headers }));
	if (!canceled.ok) return canceled;
	if (!canceled.data || canceled.data.organizationId !== access.data.workspaceId) return failure('not_found', 'Invitation not found.');
	return success(toInvitation(canceled.data));
}

/** The membership created by accepting an invitation. */
export interface AcceptedInvitation {
	readonly memberId: string;
	readonly role: string;
	readonly workspaceId: string;
}

/** An invitation as its recipient sees it before accepting it. */
export interface InvitationPreview {
	/** The invited email address. */
	readonly email: string;
	readonly expiresAt: Date;
	readonly id: string;
	/** The email of the member who sent it. */
	readonly inviterEmail: string;
	/** The roles the recipient will get. */
	readonly roles: readonly WorkspaceRole[];
	readonly workspaceId: string;
	readonly workspaceName: string;
}

/**
 * Reads an invitation for its recipient: the caller's email must be the
 * invited one. A missing, expired, used or cancelled invitation is
 * `not_found`; one addressed to another email is `forbidden`.
 *
 * @param caller - The signed-in user.
 * @param invitationId - The invitation id, from the invitation link.
 */
export async function getWorkspaceInvitation(caller: WorkspaceCaller, invitationId: string): Promise<AuthResult<InvitationPreview>> {
	if (!idSchema.safeParse(invitationId).success) return failure('not_found', 'Invitation not found.');

	const found = await call('Could not read the invitation.', () => auth.api.getInvitation({ headers: caller.headers, query: { id: invitationId } }));
	if (!found.ok) return found.error.code === 'validation_error' ? failure('not_found', 'Invitation not found.') : found;
	const { email, expiresAt, id, inviterEmail, organizationId, organizationName, role } = found.data;
	return success({ email, expiresAt, id, inviterEmail, roles: parseRoles(role), workspaceId: organizationId, workspaceName: organizationName });
}

/**
 * Accepts an invitation addressed to the caller's email.
 *
 * @param caller - The signed-in user.
 * @param invitationId - The invitation, from the link in the email.
 */
export async function acceptWorkspaceInvitation(caller: WorkspaceCaller, invitationId: string): Promise<AuthResult<AcceptedInvitation>> {
	if (!idSchema.safeParse(invitationId).success) return failure('not_found', 'Invitation not found.');

	const accepted = await call('Could not accept the invitation.', () => auth.api.acceptInvitation({ body: { invitationId }, headers: caller.headers }));
	if (!accepted.ok) return accepted;
	if (!accepted.data?.member) return failure('not_found', 'Invitation not found.');
	const { id, organizationId, role } = accepted.data.member;
	return success({ memberId: id, role, workspaceId: organizationId });
}
