import { describe, expect, test } from 'bun:test';
import { can, isWorkspaceRole, parseRoles, type WorkspacePermission, type WorkspaceRole } from './permissions';

/** Who may do what: every row must stay true. */
const MATRIX: readonly (readonly [WorkspacePermission, Readonly<Record<WorkspaceRole, boolean>>])[] = [
	[{ template: ['read'] }, { admin: true, editor: true, owner: true, viewer: true }],
	[{ template: ['create'] }, { admin: true, editor: true, owner: true, viewer: false }],
	[{ template: ['update'] }, { admin: true, editor: true, owner: true, viewer: false }],
	[{ template: ['delete'] }, { admin: true, editor: true, owner: true, viewer: false }],
	[{ organization: ['update'] }, { admin: true, editor: false, owner: true, viewer: false }],
	[{ organization: ['delete'] }, { admin: false, editor: false, owner: true, viewer: false }],
	[{ member: ['create', 'update', 'delete'] }, { admin: true, editor: false, owner: true, viewer: false }],
	[{ invitation: ['create', 'cancel'] }, { admin: true, editor: false, owner: true, viewer: false }],
	[{ apiKey: ['create', 'read', 'update', 'delete'] }, { admin: true, editor: false, owner: true, viewer: false }],
	[{ apiKey: ['read'] }, { admin: true, editor: false, owner: true, viewer: false }],
	[{ auditLog: ['read'] }, { admin: true, editor: false, owner: true, viewer: false }],
];

describe('can', () => {
	for (const [permission, expected] of MATRIX) {
		for (const [role, allowed] of Object.entries(expected)) {
			test(`${role} ${allowed ? 'can' : 'cannot'} ${JSON.stringify(permission)}`, () => {
				expect(isWorkspaceRole(role) && can([role], permission)).toBe(allowed);
			});
		}
	}

	test('requires every listed action', () => {
		expect(can(['viewer'], { template: ['read', 'update'] })).toBe(false);
	});

	test('grants what any of several roles grants', () => {
		expect(can(['viewer', 'editor'], { template: ['update'] })).toBe(true);
	});

	test('grants nothing without roles', () => {
		expect(can([], { template: ['read'] })).toBe(false);
	});
});

describe('parseRoles', () => {
	test('splits comma-separated roles and drops unknown ones', () => {
		expect(parseRoles('admin, editor')).toEqual(['admin', 'editor']);
		expect(parseRoles('member')).toEqual([]);
		expect(parseRoles('toString')).toEqual([]);
	});
});
