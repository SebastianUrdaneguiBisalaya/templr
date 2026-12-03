import { describe, expect, test } from 'bun:test';
import { workspacesBlockingDeletion } from './deletion';

const ME = 'me';

describe('workspacesBlockingDeletion', () => {
	test('blocks a workspace where the user is the only owner and others remain', () => {
		const memberships = [
			{ organizationId: 'shared', role: 'owner', userId: ME },
			{ organizationId: 'shared', role: 'editor', userId: 'ada' },
		];
		expect(workspacesBlockingDeletion(ME, memberships)).toEqual(['shared']);
	});

	test('allows a workspace where the user is the only member', () => {
		expect(workspacesBlockingDeletion(ME, [{ organizationId: 'solo', role: 'owner', userId: ME }])).toEqual([]);
	});

	test('allows a workspace with another owner, also in a role list', () => {
		const memberships = [
			{ organizationId: 'shared', role: 'owner', userId: ME },
			{ organizationId: 'shared', role: 'admin,owner', userId: 'ada' },
		];
		expect(workspacesBlockingDeletion(ME, memberships)).toEqual([]);
	});

	test('allows a workspace where the user is not an owner', () => {
		const memberships = [
			{ organizationId: 'shared', role: 'owner', userId: 'ada' },
			{ organizationId: 'shared', role: 'viewer', userId: ME },
		];
		expect(workspacesBlockingDeletion(ME, memberships)).toEqual([]);
	});

	test('reports only the blocking workspaces', () => {
		const memberships = [
			{ organizationId: 'solo', role: 'owner', userId: ME },
			{ organizationId: 'shared', role: 'owner', userId: ME },
			{ organizationId: 'shared', role: 'viewer', userId: 'ada' },
			{ organizationId: 'other', role: 'editor', userId: ME },
			{ organizationId: 'other', role: 'owner', userId: 'grace' },
		];
		expect(workspacesBlockingDeletion(ME, memberships)).toEqual(['shared']);
	});
});
