import { describe, expect, test } from 'bun:test';
import { toUserWorkspace } from './schemas';

const row = { createdAt: new Date('2026-11-30T00:00:00Z'), id: 'w1', name: 'Acme', slug: 'acme-abc123' };

describe('toUserWorkspace', () => {
	test('keeps the workspace and the member roles', () => {
		expect(toUserWorkspace({ ...row, role: 'admin' })).toEqual({ ...row, roles: ['admin'] });
		expect(toUserWorkspace({ ...row, role: 'owner, editor' }).roles).toEqual(['owner', 'editor']);
	});

	test('drops roles that are not workspace roles', () => {
		expect(toUserWorkspace({ ...row, role: 'member' }).roles).toEqual([]);
	});
});
