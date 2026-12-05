import { describe, expect, mock, test } from 'bun:test';

interface VerifyResult {
	readonly error?: object | null;
	readonly key: { readonly id: string; readonly permissions: Record<string, string[]> | null; readonly referenceId: string } | null;
	readonly valid: boolean;
}

let verifyResult: VerifyResult = { key: null, valid: false };
const verifiedKeys: string[] = [];

// `verify.ts` imports the Better Auth instance, which needs the database and environment.
mock.module('../authentication/auth', () => ({
	auth: {
		api: {
			verifyApiKey: async ({ body }: { readonly body: { readonly key: string } }) => {
				verifiedKeys.push(body.key);
				return await Promise.resolve(verifyResult);
			},
		},
	},
}));

const { requireApiKey } = await import('./verify');

const withKey = new Headers({ 'x-api-key': 'templr_secret' });

describe('requireApiKey', () => {
	test('requires a key', async () => {
		expect((await requireApiKey(new Headers(), { template: ['read'] })).error?.code).toBe('unauthorized');
	});

	test('rejects invalid or expired keys', async () => {
		verifyResult = { key: null, valid: false };
		expect((await requireApiKey(withKey, { template: ['read'] })).error?.code).toBe('unauthorized');
		expect(verifiedKeys.at(-1)).toBe('templr_secret');
	});

	test('reports rate limited keys with the retry delay', async () => {
		verifyResult = { error: { code: 'RATE_LIMITED', details: { tryAgainIn: 4200 }, message: 'Rate limit exceeded.' }, key: null, valid: false };
		const result = await requireApiKey(withKey, { template: ['read'] });
		expect(result.error).toMatchObject({ code: 'rate_limited', retryAfterSeconds: 5 });
	});

	test('forbids actions outside the scope', async () => {
		verifyResult = { key: { id: 'k1', permissions: { template: ['read'] }, referenceId: 'w1' }, valid: true };
		expect((await requireApiKey(withKey, { template: ['update'] })).error?.code).toBe('forbidden');
	});

	test('returns the workspace and scope of a valid key', async () => {
		verifyResult = { key: { id: 'k1', permissions: { template: ['read', 'create', 'update', 'delete'] }, referenceId: 'w1' }, valid: true };
		expect(await requireApiKey(withKey, { template: ['delete'] })).toEqual({ data: { grants: [], keyId: 'k1', scope: 'write', workspaceId: 'w1' }, ok: true });
	});

	test('allows reading the audit log only to keys with the audit grant', async () => {
		verifyResult = { key: { id: 'k1', permissions: { template: ['read', 'create', 'update', 'delete'] }, referenceId: 'w1' }, valid: true };
		expect((await requireApiKey(withKey, { auditLog: ['read'] })).error?.code).toBe('forbidden');

		verifyResult = { key: { id: 'k1', permissions: { auditLog: ['read'], template: ['read'] }, referenceId: 'w1' }, valid: true };
		expect(await requireApiKey(withKey, { auditLog: ['read'] })).toEqual({ data: { grants: ['audit'], keyId: 'k1', scope: 'read', workspaceId: 'w1' }, ok: true });
	});

	test('allows reading payments only to keys with the billing grant', async () => {
		verifyResult = { key: { id: 'k1', permissions: { auditLog: ['read'], template: ['read'] }, referenceId: 'w1' }, valid: true };
		expect((await requireApiKey(withKey, { billing: ['read'] })).error?.code).toBe('forbidden');

		verifyResult = { key: { id: 'k1', permissions: { billing: ['read'], template: ['read'] }, referenceId: 'w1' }, valid: true };
		expect(await requireApiKey(withKey, { billing: ['read'] })).toEqual({ data: { grants: ['billing'], keyId: 'k1', scope: 'read', workspaceId: 'w1' }, ok: true });
	});
});
