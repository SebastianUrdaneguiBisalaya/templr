import { describe, expect, test } from 'bun:test';
import { AuthError } from '@templr/auth/errors';
import { can, type WorkspaceRole } from '@templr/auth/permissions';
import { fromAuthError, TEMPLATE_PERMISSIONS, type TemplateOperation } from './permissions';

const OPERATIONS: readonly TemplateOperation[] = ['create', 'delete', 'get', 'list', 'listVersions', 'publish', 'update'];
const WRITERS: readonly WorkspaceRole[] = ['owner', 'admin', 'editor'];

describe('TEMPLATE_PERMISSIONS', () => {
	test.each(WRITERS)('%s may perform every operation', role => {
		for (const operation of OPERATIONS) expect(can([role], TEMPLATE_PERMISSIONS[operation])).toBeTrue();
	});

	test('viewer may only get, list and list versions', () => {
		expect(can(['viewer'], TEMPLATE_PERMISSIONS.get)).toBeTrue();
		expect(can(['viewer'], TEMPLATE_PERMISSIONS.list)).toBeTrue();
		expect(can(['viewer'], TEMPLATE_PERMISSIONS.listVersions)).toBeTrue();
		expect(can(['viewer'], TEMPLATE_PERMISSIONS.publish)).toBeFalse();
		expect(can(['viewer'], TEMPLATE_PERMISSIONS.create)).toBeFalse();
		expect(can(['viewer'], TEMPLATE_PERMISSIONS.update)).toBeFalse();
		expect(can(['viewer'], TEMPLATE_PERMISSIONS.delete)).toBeFalse();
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
