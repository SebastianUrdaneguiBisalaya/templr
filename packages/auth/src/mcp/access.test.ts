import { describe, expect, test } from 'bun:test';
import { accessTokenClaimsSchema, credentialKindOf, decideOAuthAccess } from './access';

const USER = '0b8f3f5e-3d0c-4b8e-9a51-2f8f6f2a1c11';
const WORKSPACE = '6f1d1a3e-8c47-4d0e-b4a2-9c1e5d7b2a90';

describe('credentialKindOf', () => {
	test('reads an API key from x-api-key or a bearer token with the key prefix', () => {
		expect(credentialKindOf(new Headers({ 'x-api-key': 'templr_abc' }))).toBe('api_key');
		expect(credentialKindOf(new Headers({ authorization: 'Bearer templr_abc' }))).toBe('api_key');
	});

	test('treats any other bearer or DPoP token as an OAuth token', () => {
		expect(credentialKindOf(new Headers({ authorization: 'Bearer eyJhbGciOiJFZERTQSJ9.e30.sig' }))).toBe('oauth');
		expect(credentialKindOf(new Headers({ authorization: 'DPoP templr_looks_like_a_key' }))).toBe('oauth');
	});

	test('finds no credential without the headers or with another scheme', () => {
		expect(credentialKindOf(new Headers())).toBeNull();
		expect(credentialKindOf(new Headers({ authorization: 'Basic dXNlcjpwYXNz' }))).toBeNull();
		expect(credentialKindOf(new Headers({ 'x-api-key': '  ' }))).toBeNull();
	});
});

describe('accessTokenClaimsSchema', () => {
	test('requires the user, the client and the workspace', () => {
		expect(accessTokenClaimsSchema.safeParse({ azp: 'client', scope: 'read', sub: USER, workspace_id: WORKSPACE }).success).toBe(true);
		expect(accessTokenClaimsSchema.safeParse({ azp: 'client', scope: 'read', sub: USER }).success).toBe(false);
		expect(accessTokenClaimsSchema.safeParse({ azp: 'client', scope: 'read', sub: USER, workspace_id: 'not-a-uuid' }).success).toBe(false);
	});
});

describe('decideOAuthAccess', () => {
	test('gives write only when the token grants it and the role can write', () => {
		expect(decideOAuthAccess({ connected: true, memberRole: 'editor', scopes: ['read', 'write'] }).data?.access).toBe('write');
		expect(decideOAuthAccess({ connected: true, memberRole: 'viewer', scopes: ['read', 'write'] }).data?.access).toBe('read');
		expect(decideOAuthAccess({ connected: true, memberRole: 'owner', scopes: ['read'] }).data?.access).toBe('read');
	});

	test('rejects tokens of revoked apps, former members and tokens without access', () => {
		expect(decideOAuthAccess({ connected: false, memberRole: 'owner', scopes: ['write'] }).error?.code).toBe('unauthorized');
		expect(decideOAuthAccess({ connected: true, memberRole: undefined, scopes: ['write'] }).error?.code).toBe('unauthorized');
		expect(decideOAuthAccess({ connected: true, memberRole: 'owner', scopes: ['openid', 'offline_access'] }).error?.code).toBe('unauthorized');
	});
});
