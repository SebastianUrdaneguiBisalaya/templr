import { describe, expect, test } from 'bun:test';
import { consentWorkspaceOf } from './consent-workspace';
import { accessOfScopes, approvableAccesses, mcpResourceOf, scopesForAccess } from './oauth';

describe('mcpResourceOf', () => {
	test('is the MCP route of the app', () => {
		expect(mcpResourceOf('https://app.templr.dev')).toBe('https://app.templr.dev/api/mcp');
		expect(mcpResourceOf('http://localhost:3000/')).toBe('http://localhost:3000/api/mcp');
	});
});

describe('accessOfScopes', () => {
	test('write includes reading', () => {
		expect(accessOfScopes(['openid', 'write'])).toBe('write');
		expect(accessOfScopes(['read'])).toBe('read');
		expect(accessOfScopes(['openid', 'offline_access'])).toBeNull();
	});
});

describe('approvableAccesses', () => {
	test('offers write only to roles that can write', () => {
		expect(approvableAccesses(['read', 'write'], true)).toEqual(['read', 'write']);
		expect(approvableAccesses(['read', 'write'], false)).toEqual(['read']);
	});

	test('only offers what the app requested', () => {
		expect(approvableAccesses(['write'], true)).toEqual(['write']);
		expect(approvableAccesses(['openid'], true)).toEqual([]);
	});
});

describe('scopesForAccess', () => {
	test('drops write when the user approves read, keeping the other requested scopes', () => {
		expect(scopesForAccess(['openid', 'offline_access', 'read', 'write'], 'read')).toEqual(['openid', 'offline_access', 'read']);
		expect(scopesForAccess(['offline_access', 'read', 'write'], 'write')).toEqual(['offline_access', 'read', 'write']);
	});
});

describe('consentWorkspaceOf', () => {
	test('is the active workspace of the session', () => {
		const workspaceId = '6f1d1a3e-8c47-4d0e-b4a2-9c1e5d7b2a90';
		expect(consentWorkspaceOf({ activeOrganizationId: workspaceId, id: 'session' })).toBe(workspaceId);
		expect(consentWorkspaceOf({ activeOrganizationId: null })).toBeUndefined();
		expect(consentWorkspaceOf({})).toBeUndefined();
	});
});
