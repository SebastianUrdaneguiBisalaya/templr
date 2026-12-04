import { describe, expect, test } from 'bun:test';
import type { WorkspaceCaller, WorkspaceMember } from '@templr/auth';
import { AuthError } from '@templr/auth/errors';
import { encodeCursor, type PageQuery } from '@templr/database/pagination';
import { fakeQuotas } from '../actions/fake-quotas';
import { type WorkspaceOperationsDeps, type WorkspacesApi, workspaceOperations } from './operations';

const caller: WorkspaceCaller = { headers: new Headers({ cookie: 'session=abc' }), userId: 'user-from-session' };
const WORKSPACE_ID = '7c1e2d3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f';
const VIEWER_WORKSPACE_ID = '9d8c7b6a-5f4e-4d3c-8b2a-1f0e9d8c7b6a';
const UNKNOWN_WORKSPACE_ID = '11111111-2222-4333-8444-555555555555';
const OWN_MEMBER_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const LAST_OWNER_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const EDITOR_MEMBER_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const INVITATION_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

/** The caller's role in each workspace; any other workspace is not accessible. */
const ROLES: Readonly<Record<string, 'admin' | 'viewer'>> = { [VIEWER_WORKSPACE_ID]: 'viewer', [WORKSPACE_ID]: 'admin' };

const member: WorkspaceMember = {
	createdAt: new Date('2026-11-30T00:00:00Z'),
	email: 'jane@example.com',
	id: EDITOR_MEMBER_ID,
	image: null,
	name: 'Jane',
	role: 'editor',
	userId: 'jane',
};

const fail = (code: 'forbidden' | 'not_found' | 'validation_error', message: string) => ({ error: new AuthError(code, message), ok: false as const });

/**
 * A fake `@templr/auth` that mirrors its rules: non-members get `not_found`,
 * viewers cannot manage, nobody changes their own role, the last owner stays.
 * Records every caller it gets.
 */
function fakeWorkspaces(calls: WorkspaceCaller[], queries: PageQuery[] = []): WorkspacesApi {
	const access = (who: WorkspaceCaller, workspaceId: string, manage: boolean) => {
		calls.push(who);
		const role = ROLES[workspaceId];
		if (role === undefined) return fail('not_found', 'Workspace not found.');
		if (manage && role === 'viewer') return fail('forbidden', 'You do not have permission to do this.');
		return undefined;
	};
	const invitation = { email: 'new@example.com', expiresAt: new Date('2026-12-07T00:00:00Z'), id: 'inv', inviterId: caller.userId, role: 'editor', status: 'pending', workspaceId: WORKSPACE_ID };
	return {
		acceptWorkspaceInvitation: who => {
			calls.push(who);
			return Promise.resolve({ data: { memberId: 'm', role: 'editor', workspaceId: WORKSPACE_ID }, ok: true });
		},
		cancelWorkspaceInvitation: (who, workspaceId) => Promise.resolve(access(who, workspaceId, true) ?? { data: { ...invitation, status: 'canceled' }, ok: true }),
		createWorkspace: (who, input) => {
			calls.push(who);
			return Promise.resolve({ data: { createdAt: new Date(), id: WORKSPACE_ID, name: input.name, slug: 'acme-abc123' }, ok: true });
		},
		getWorkspaceInvitation: (who, invitationId) => {
			calls.push(who);
			return Promise.resolve(
				invitationId === INVITATION_ID
					? {
							data: {
								email: 'new@example.com',
								expiresAt: invitation.expiresAt,
								id: invitationId,
								inviterEmail: 'owner@example.com',
								roles: ['editor'],
								workspaceId: WORKSPACE_ID,
								workspaceName: 'Acme',
							},
							ok: true,
						}
					: fail('not_found', 'Invitation not found.')
			);
		},
		inviteWorkspaceMember: (who, workspaceId) => Promise.resolve(access(who, workspaceId, true) ?? { data: invitation, ok: true }),
		listWorkspaceInvitations: (who, workspaceId) => Promise.resolve(access(who, workspaceId, true) ?? { data: [invitation], ok: true }),
		listUserWorkspaces: who => {
			calls.push(who);
			return Promise.resolve({
				data: [
					{ createdAt: new Date(), id: WORKSPACE_ID, name: 'Acme', roles: ['admin'], slug: 'acme' },
					{ createdAt: new Date(), id: VIEWER_WORKSPACE_ID, name: 'Client', roles: ['viewer'], slug: 'client' },
				],
				ok: true,
			});
		},
		listWorkspaceMembers: (who, workspaceId) => Promise.resolve(access(who, workspaceId, false) ?? { data: [member], ok: true }),
		listWorkspaceMembersPage: (who, workspaceId, query) => {
			queries.push(query);
			return Promise.resolve(access(who, workspaceId, false) ?? { data: { items: [member], nextCursor: null, total: 1 }, ok: true });
		},
		removeWorkspaceMember: (who, workspaceId, memberId) =>
			Promise.resolve(
				access(who, workspaceId, true) ?? (memberId === LAST_OWNER_ID ? fail('validation_error', 'You cannot leave the organization as the only owner') : { data: { id: memberId }, ok: true })
			),
		setActiveWorkspace: (who, workspaceId) => Promise.resolve(access(who, workspaceId, false) ?? { data: { createdAt: new Date(), id: workspaceId, name: 'Client', slug: 'client' }, ok: true }),
		transferWorkspaceOwnership: (who, workspaceId, memberId) =>
			Promise.resolve(
				access(who, workspaceId, true) ??
					(memberId === OWN_MEMBER_ID ? fail('forbidden', 'You already own this workspace.') : { data: { memberId, ownerUserId: 'jane', previousOwnerUserId: who.userId }, ok: true })
			),
		updateMemberRole: (who, workspaceId, memberId, role) =>
			Promise.resolve(access(who, workspaceId, true) ?? (memberId === OWN_MEMBER_ID ? fail('forbidden', 'You cannot change your own role.') : { data: role, ok: true })),
		updateWorkspace: (who, workspaceId, input) =>
			Promise.resolve(access(who, workspaceId, true) ?? { data: { createdAt: new Date(), id: workspaceId, name: input.name ?? 'Acme', slug: 'acme' }, ok: true }),
	};
}

function setup(signedIn = true, quotas: WorkspaceOperationsDeps['quotas'] = null) {
	const calls: WorkspaceCaller[] = [];
	let refreshes = 0;
	const operations = workspaceOperations({
		quotas,
		currentUser: () => Promise.resolve(signedIn ? { data: caller, ok: true } : { error: new AuthError('unauthorized', 'You must be signed in.'), ok: false }),
		refresh: () => {
			refreshes += 1;
		},
		workspaces: fakeWorkspaces(calls),
	});
	return { calls, operations, refreshes: () => refreshes };
}

describe('workspace operations', () => {
	test('read an invitation for its recipient without refreshing the page', async () => {
		const { calls, operations, refreshes } = setup();

		expect(await operations.getInvitation(INVITATION_ID)).toMatchObject({ data: { roles: ['editor'], workspaceName: 'Acme' }, ok: true });
		expect(await operations.getInvitation('unknown')).toMatchObject({ error: { code: 'not_found' }, ok: false });
		expect(calls).toEqual([caller, caller]);
		expect(refreshes()).toBe(0);
	});

	test('run as the session caller and refresh the page after a write', async () => {
		const { calls, operations, refreshes } = setup();

		expect(await operations.create({ name: 'Acme' })).toMatchObject({ data: { name: 'Acme' }, ok: true });
		expect(calls).toEqual([caller]);
		expect(refreshes()).toBe(1);
	});

	test('let any member list members but only managers change them', async () => {
		const { operations, refreshes } = setup();

		expect(await operations.listMembers(VIEWER_WORKSPACE_ID)).toEqual({ data: [member], ok: true });
		for (const result of [
			await operations.update(VIEWER_WORKSPACE_ID, { name: 'Nope' }),
			await operations.updateMemberRole(VIEWER_WORKSPACE_ID, EDITOR_MEMBER_ID, 'admin'),
			await operations.removeMember(VIEWER_WORKSPACE_ID, EDITOR_MEMBER_ID),
			await operations.invite(VIEWER_WORKSPACE_ID, { email: 'new@example.com', role: 'viewer' }),
			await operations.cancelInvitation(VIEWER_WORKSPACE_ID, 'inv'),
			await operations.listInvitations(VIEWER_WORKSPACE_ID),
		]) {
			expect(result).toMatchObject({ error: { code: 'forbidden' }, ok: false });
		}
		expect(refreshes()).toBe(0);
	});

	test('keep the role rules of the package', async () => {
		const { operations } = setup();

		expect(await operations.updateMemberRole(WORKSPACE_ID, OWN_MEMBER_ID, 'admin')).toMatchObject({ error: { code: 'forbidden', message: 'You cannot change your own role.' }, ok: false });
		expect(await operations.removeMember(WORKSPACE_ID, LAST_OWNER_ID)).toMatchObject({ error: { code: 'validation_error' }, ok: false });
		expect(await operations.updateMemberRole(WORKSPACE_ID, EDITOR_MEMBER_ID, 'admin')).toEqual({ data: 'admin', ok: true });
	});

	test('transfer the workspace as the session caller and refresh', async () => {
		const { operations, refreshes } = setup();

		expect(await operations.transferOwnership(WORKSPACE_ID, EDITOR_MEMBER_ID)).toEqual({ data: { memberId: EDITOR_MEMBER_ID, ownerUserId: 'jane', previousOwnerUserId: caller.userId }, ok: true });
		expect(await operations.transferOwnership(WORKSPACE_ID, OWN_MEMBER_ID)).toMatchObject({ error: { code: 'forbidden' }, ok: false });
		expect(await operations.transferOwnership(VIEWER_WORKSPACE_ID, EDITOR_MEMBER_ID)).toMatchObject({ error: { code: 'forbidden' }, ok: false });
		expect(refreshes()).toBe(1);
	});

	test('invite, list and cancel invitations', async () => {
		const { operations } = setup();

		expect(await operations.invite(WORKSPACE_ID, { email: 'new@example.com', role: 'editor' })).toMatchObject({ data: { email: 'new@example.com', status: 'pending' }, ok: true });
		expect(await operations.listInvitations(WORKSPACE_ID)).toMatchObject({ data: [{ id: 'inv' }], ok: true });
		expect(await operations.cancelInvitation(WORKSPACE_ID, 'inv')).toMatchObject({ data: { status: 'canceled' }, ok: true });
		expect(await operations.acceptInvitation('inv')).toMatchObject({ data: { workspaceId: WORKSPACE_ID }, ok: true });
	});

	test('list members one page at a time with the parsed cursor and limit', async () => {
		const queries: PageQuery[] = [];
		const operations = workspaceOperations({ quotas: null, currentUser: () => Promise.resolve({ data: caller, ok: true }), refresh: () => undefined, workspaces: fakeWorkspaces([], queries) });
		const cursor = { at: '2026-12-03 10:00:00.123456+00', id: EDITOR_MEMBER_ID };

		expect(await operations.listMembersPage(VIEWER_WORKSPACE_ID)).toEqual({ data: { items: [member], nextCursor: null, total: 1 }, ok: true });
		expect(await operations.listMembersPage(WORKSPACE_ID, { cursor: encodeCursor(cursor), limit: 5 })).toMatchObject({ ok: true });
		expect(queries).toEqual([
			{ cursor: undefined, limit: 20 },
			{ cursor, limit: 5 },
		]);
		expect(await operations.listMembersPage(WORKSPACE_ID, { cursor: 'not-a-cursor' })).toMatchObject({ error: { code: 'invalid_input' }, ok: false });
		expect(await operations.listMembersPage(UNKNOWN_WORKSPACE_ID)).toMatchObject({ error: { code: 'not_found' }, ok: false });
	});

	test('return not_found for workspaces the caller does not belong to', async () => {
		const { operations } = setup();

		expect(await operations.listMembers(UNKNOWN_WORKSPACE_ID)).toMatchObject({ error: { code: 'not_found' }, ok: false });
		expect(await operations.removeMember(UNKNOWN_WORKSPACE_ID, EDITOR_MEMBER_ID)).toMatchObject({ error: { code: 'not_found' }, ok: false });
	});

	test('return unauthorized without a session and never reach the package', async () => {
		const { calls, operations } = setup(false);

		expect(await operations.acceptInvitation('inv')).toMatchObject({ error: { code: 'unauthorized' }, ok: false });
		expect(calls).toEqual([]);
	});

	test('reject arguments of the wrong shape with invalid_input', async () => {
		const { calls, operations } = setup();

		// Server Actions receive whatever the client sends; `Reflect.apply` sends a number where the types expect a string.
		expect(await Reflect.apply(operations.removeMember, undefined, [WORKSPACE_ID, 42])).toMatchObject({ error: { code: 'invalid_input' }, ok: false });
		expect(calls).toEqual([]);
	});

	test("list the caller's workspaces with their roles", async () => {
		const { calls, operations } = setup();

		const listed = await operations.listMine();

		expect(listed).toMatchObject({
			data: [
				{ id: WORKSPACE_ID, roles: ['admin'] },
				{ id: VIEWER_WORKSPACE_ID, roles: ['viewer'] },
			],
			ok: true,
		});
		expect(calls).toEqual([caller]);
	});

	test('switch to any workspace the caller belongs to, whatever their role, and refresh', async () => {
		const { operations, refreshes } = setup();

		expect(await operations.setActive(VIEWER_WORKSPACE_ID)).toMatchObject({ data: { id: VIEWER_WORKSPACE_ID }, ok: true });
		expect(refreshes()).toBe(1);
	});

	test('do not switch to a workspace the caller does not belong to', async () => {
		const { operations, refreshes } = setup();

		expect(await operations.setActive(UNKNOWN_WORKSPACE_ID)).toMatchObject({ error: { code: 'not_found' }, ok: false });
		expect(refreshes()).toBe(0);
	});
});

describe('workspace quotas', () => {
	test('creating a workspace checks the workspaces quota of the caller', async () => {
		const { quotas } = fakeQuotas({ exceeded: ['checkWorkspace'] });
		const { calls, operations } = setup(true, quotas);

		expect(await operations.create({ name: 'Client' })).toMatchObject({ error: { code: 'quota_exceeded' }, ok: false });
		expect(calls).toEqual([]);
	});

	test('inviting a viewer is never limited; inviting an editor checks the editors quota', async () => {
		const { calls, quotas } = fakeQuotas({ exceeded: ['checkEditor'] });
		const { operations } = setup(true, quotas);

		expect(await operations.invite(WORKSPACE_ID, { email: 'viewer@example.com', role: 'viewer' })).toMatchObject({ ok: true });
		expect(await operations.invite(WORKSPACE_ID, { email: 'editor@example.com', role: 'editor' })).toMatchObject({ error: { code: 'quota_exceeded' }, ok: false });
		expect(calls).toEqual([{ caller: { userId: caller.userId }, check: 'checkEditor', subject: WORKSPACE_ID }]);
	});

	test("transferring the workspace checks the new owner's workspaces quota before transferring", async () => {
		const { calls, quotas } = fakeQuotas({ exceeded: ['checkTransfer'] });
		const { calls: packageCalls, operations } = setup(true, quotas);

		expect(await operations.transferOwnership(WORKSPACE_ID, EDITOR_MEMBER_ID)).toMatchObject({ error: { code: 'quota_exceeded' }, ok: false });
		expect(calls).toEqual([{ caller: { memberId: EDITOR_MEMBER_ID, userId: caller.userId }, check: 'checkTransfer', subject: WORKSPACE_ID }]);
		expect(packageCalls).toEqual([]);
	});

	test('giving a member an editing role checks the quota for that member; making them a viewer does not', async () => {
		const { calls, quotas } = fakeQuotas();
		const { operations } = setup(true, quotas);

		expect(await operations.updateMemberRole(WORKSPACE_ID, EDITOR_MEMBER_ID, 'admin')).toMatchObject({ ok: true });
		expect(await operations.updateMemberRole(WORKSPACE_ID, EDITOR_MEMBER_ID, 'viewer')).toMatchObject({ ok: true });
		expect(calls).toEqual([{ caller: { memberId: EDITOR_MEMBER_ID, userId: caller.userId }, check: 'checkEditor', subject: WORKSPACE_ID }]);
	});
});
