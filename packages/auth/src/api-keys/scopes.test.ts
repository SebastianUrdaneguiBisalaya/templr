import { describe, expect, test } from 'bun:test';
import { grantsOf, permissionsOf, scopeAllows, scopeOf } from './scopes';

describe('permissionsOf / scopeOf', () => {
	test('round-trips every scope', () => {
		expect(scopeOf(permissionsOf('read'))).toBe('read');
		expect(scopeOf(permissionsOf('write'))).toBe('write');
	});

	test('stores the template actions of each scope', () => {
		expect(permissionsOf('read')).toEqual({ template: ['read'] });
		expect(permissionsOf('write')).toEqual({ template: ['read', 'create', 'update', 'delete'] });
	});

	test('returns null for keys that cannot read templates', () => {
		expect(scopeOf(null)).toBeNull();
		expect(scopeOf({})).toBeNull();
		expect(scopeOf({ template: ['update'] })).toBeNull();
	});
});

describe('scopeAllows', () => {
	test('read only reads', () => {
		expect(scopeAllows('read', { template: ['read'] })).toBe(true);
		for (const action of ['create', 'update', 'delete'] as const) expect(scopeAllows('read', { template: [action] })).toBe(false);
	});

	test('write reads, creates, updates and deletes', () => {
		expect(scopeAllows('write', { template: ['read', 'create', 'update', 'delete'] })).toBe(true);
	});

	test('never grants workspace management', () => {
		expect(scopeAllows('write', { member: ['create'] })).toBe(false);
		expect(scopeAllows('write', { apiKey: ['create'] })).toBe(false);
		expect(scopeAllows('write', { apiKey: ['create'] }, ['audit'])).toBe(false);
	});

	test('reads the audit log only with the audit grant', () => {
		expect(scopeAllows('write', { auditLog: ['read'] })).toBe(false);
		expect(scopeAllows('read', { auditLog: ['read'] }, ['audit'])).toBe(true);
	});
});

describe('permissionsOf / grantsOf', () => {
	test('stores grants beside the scope and reads them back', () => {
		expect(permissionsOf('read', ['audit', 'audit'])).toEqual({ auditLog: ['read'], template: ['read'] });
		expect(grantsOf(permissionsOf('write', ['audit']))).toEqual(['audit']);
		expect(scopeOf(permissionsOf('write', ['audit']))).toBe('write');
	});

	test('reads no grants from keys without them', () => {
		expect(grantsOf(permissionsOf('write'))).toEqual([]);
		expect(grantsOf(null)).toEqual([]);
	});
});
