import { describe, expect, test } from 'bun:test';
import { AuthError } from '@templr/auth/errors';
import { can, type WorkspaceRole } from '@templr/auth/permissions';
import { BRAND_KIT_PERMISSIONS, type BrandKitOperation, fromAuthError } from './permissions';

const OPERATIONS: readonly BrandKitOperation[] = ['create', 'delete', 'get', 'list', 'setDefault', 'update'];
const WRITERS: readonly WorkspaceRole[] = ['owner', 'admin', 'editor'];

describe('BRAND_KIT_PERMISSIONS', () => {
	test.each(WRITERS)('%s may perform every operation', role => {
		for (const operation of OPERATIONS) expect(can([role], BRAND_KIT_PERMISSIONS[operation])).toBeTrue();
	});

	test('viewer may only get and list', () => {
		expect(can(['viewer'], BRAND_KIT_PERMISSIONS.get)).toBeTrue();
		expect(can(['viewer'], BRAND_KIT_PERMISSIONS.list)).toBeTrue();
		expect(can(['viewer'], BRAND_KIT_PERMISSIONS.create)).toBeFalse();
		expect(can(['viewer'], BRAND_KIT_PERMISSIONS.update)).toBeFalse();
		expect(can(['viewer'], BRAND_KIT_PERMISSIONS.setDefault)).toBeFalse();
		expect(can(['viewer'], BRAND_KIT_PERMISSIONS.delete)).toBeFalse();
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
