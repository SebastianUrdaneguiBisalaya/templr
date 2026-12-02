import { describe, expect, test } from 'bun:test';
import { AuthError } from '@templr/auth/errors';
import { can, type WorkspaceRole } from '@templr/auth/permissions';
import { COMPONENT_PERMISSIONS, type ComponentOperation, fromAuthError } from './permissions';

const OPERATIONS: readonly ComponentOperation[] = ['create', 'delete', 'get', 'list', 'update'];
const WRITERS: readonly WorkspaceRole[] = ['owner', 'admin', 'editor'];

describe('COMPONENT_PERMISSIONS', () => {
	test.each(WRITERS)('%s may perform every operation', role => {
		for (const operation of OPERATIONS) expect(can([role], COMPONENT_PERMISSIONS[operation])).toBeTrue();
	});

	test('viewer may only get and list', () => {
		expect(can(['viewer'], COMPONENT_PERMISSIONS.get)).toBeTrue();
		expect(can(['viewer'], COMPONENT_PERMISSIONS.list)).toBeTrue();
		expect(can(['viewer'], COMPONENT_PERMISSIONS.create)).toBeFalse();
		expect(can(['viewer'], COMPONENT_PERMISSIONS.update)).toBeFalse();
		expect(can(['viewer'], COMPONENT_PERMISSIONS.delete)).toBeFalse();
	});
});

describe('fromAuthError', () => {
	test('keeps forbidden and database errors', () => {
		expect(fromAuthError(new AuthError('forbidden', 'No.')).code).toBe('forbidden');
		expect(fromAuthError(new AuthError('database_error', 'Down.')).code).toBe('database_error');
	});

	test('reports every other error as not_found', () => {
		expect(fromAuthError(new AuthError('not_found', 'Workspace not found.')).code).toBe('not_found');
		expect(fromAuthError(new AuthError('unauthorized', 'No session.')).code).toBe('not_found');
	});
});
