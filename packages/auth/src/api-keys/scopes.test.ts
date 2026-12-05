import { describe, expect, test } from 'bun:test';
import { can } from '../authorization/permissions';
import { GRANT_REQUIREMENTS, grantsOf, permissionsOf, scopeAllows, scopeOf } from './scopes';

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

	test('reads billing only with the billing grant, and never manages it', () => {
		expect(scopeAllows('write', { billing: ['read'] }, ['audit'])).toBe(false);
		expect(scopeAllows('read', { billing: ['read'] }, ['billing'])).toBe(true);
		expect(scopeAllows('write', { billing: ['manage'] }, ['billing'])).toBe(false);
	});
});

describe('permissionsOf / grantsOf', () => {
	test('stores grants beside the scope and reads them back', () => {
		expect(permissionsOf('read', ['audit', 'audit'])).toEqual({ auditLog: ['read'], template: ['read'] });
		expect(grantsOf(permissionsOf('write', ['audit']))).toEqual(['audit']);
		expect(scopeOf(permissionsOf('write', ['audit']))).toBe('write');
		expect(permissionsOf('read', ['billing', 'audit'])).toEqual({ auditLog: ['read'], billing: ['read'], template: ['read'] });
		expect(grantsOf(permissionsOf('read', ['billing', 'audit']))).toEqual(['audit', 'billing']);
	});

	test('reads no grants from keys without them', () => {
		expect(grantsOf(permissionsOf('write'))).toEqual([]);
		expect(grantsOf(null)).toEqual([]);
	});
});

describe('GRANT_REQUIREMENTS', () => {
	test('lets owners and admins give the audit grant', () => {
		expect(can(['owner'], GRANT_REQUIREMENTS.audit)).toBe(true);
		expect(can(['admin'], GRANT_REQUIREMENTS.audit)).toBe(true);
		expect(can(['editor'], GRANT_REQUIREMENTS.audit)).toBe(false);
	});

	test('lets only owners give the billing grant', () => {
		expect(can(['owner'], GRANT_REQUIREMENTS.billing)).toBe(true);
		for (const role of ['admin', 'editor', 'viewer'] as const) expect(can([role], GRANT_REQUIREMENTS.billing)).toBe(false);
	});
});
