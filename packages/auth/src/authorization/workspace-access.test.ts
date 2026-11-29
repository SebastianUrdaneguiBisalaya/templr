import { describe, expect, mock, test } from 'bun:test';

// `workspace-access.ts` imports the database client, which validates its environment on import.
mock.module('@templr/database', () => ({ db: {} }));

const { decideAccess } = await import('./workspace-access');

describe('decideAccess', () => {
	test('hides the workspace from non-members', () => {
		expect(decideAccess(undefined, { template: ['read'] }).error?.code).toBe('not_found');
	});

	test('forbids actions the role does not grant', () => {
		expect(decideAccess('viewer', { template: ['delete'] }).error?.code).toBe('forbidden');
		expect(decideAccess('member', { template: ['read'] }).error?.code).toBe('forbidden');
	});

	test('returns the roles of an allowed member', () => {
		expect(decideAccess('editor', { template: ['delete'] })).toEqual({ data: ['editor'], ok: true });
		expect(decideAccess('viewer,editor', { template: ['update'] })).toEqual({ data: ['viewer', 'editor'], ok: true });
	});
});
