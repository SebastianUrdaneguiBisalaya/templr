import { describe, expect, test } from 'bun:test';
import { can, ROLE_PERMISSIONS, WORKSPACE_ROLES, type WorkspaceRole } from './permissions';

const ROLES = Object.keys(WORKSPACE_ROLES).filter((role): role is WorkspaceRole => role in WORKSPACE_ROLES);

describe('ROLE_PERMISSIONS', () => {
	test('lists only what the access control grants, for every role', () => {
		for (const role of ROLES) {
			for (const permission of ROLE_PERMISSIONS[role]) {
				const [resource = '', action = ''] = permission.split(':');
				expect(can([role], { [resource]: [action] })).toBe(true);
			}
		}
	});

	test('gives viewers read access to templates only', () => {
		expect(ROLE_PERMISSIONS.viewer).toEqual(['template:read']);
	});

	test('lets editors write templates but not manage the workspace', () => {
		expect(ROLE_PERMISSIONS.editor).toEqual(expect.arrayContaining(['template:create', 'template:update', 'template:delete']));
		expect(ROLE_PERMISSIONS.editor).not.toContain('member:create');
		expect(ROLE_PERMISSIONS.editor).not.toContain('apiKey:read');
	});

	test('lets only owners delete the workspace', () => {
		expect(ROLE_PERMISSIONS.owner).toContain('organization:delete');
		expect(ROLE_PERMISSIONS.admin).not.toContain('organization:delete');
		expect(ROLE_PERMISSIONS.admin).toContain('apiKey:create');
	});

	test('lets only owners manage billing and read its payments', () => {
		expect(ROLE_PERMISSIONS.owner).toContain('billing:manage');
		expect(ROLE_PERMISSIONS.owner).toContain('billing:read');
		for (const role of ROLES.filter(role => role !== 'owner')) {
			expect(ROLE_PERMISSIONS[role]).not.toContain('billing:manage');
			expect(ROLE_PERMISSIONS[role]).not.toContain('billing:read');
		}
	});
});
