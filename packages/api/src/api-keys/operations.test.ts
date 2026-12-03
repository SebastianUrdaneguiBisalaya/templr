import { describe, expect, test } from 'bun:test';
import type { ApiKeySummary, CreateApiKeyInput, CreatedApiKey } from '@templr/auth';
import { AuthError } from '@templr/auth/errors';
import { encodeCursor, type PageQuery } from '@templr/database/pagination';
import { SERVER_ERROR_MESSAGE } from '../actions/result';
import { type ApiKeysApi, apiKeyOperations } from './operations';

const USER_ID = 'user-from-session';
const WORKSPACE_ID = '7c1e2d3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f';
const EDITOR_WORKSPACE_ID = '9d8c7b6a-5f4e-4d3c-8b2a-1f0e9d8c7b6a';
const UNKNOWN_WORKSPACE_ID = '11111111-2222-4333-8444-555555555555';
const KEY_ID = '0b6f1c2e-6a3e-4d1a-9f3e-2b1d4c5e6f70';

/** The role of the session user in each workspace; any other workspace is not accessible. */
const ROLES: Readonly<Record<string, 'admin' | 'editor'>> = { [EDITOR_WORKSPACE_ID]: 'editor', [WORKSPACE_ID]: 'admin' };

const summary: ApiKeySummary = {
	createdAt: new Date('2026-11-30T00:00:00Z'),
	expiresAt: null,
	id: KEY_ID,
	lastUsedAt: null,
	name: 'Production',
	rateLimit: { enabled: false },
	scope: 'read',
	start: 'tpl_ab',
};

const created: CreatedApiKey = { expiresAt: null, id: KEY_ID, key: 'tpl_full_secret', name: 'Production', rateLimit: { enabled: false }, scope: 'read', start: 'tpl_ab', workspaceId: WORKSPACE_ID };

/**
 * A fake `@templr/auth` that mirrors its rules: only owners and admins hold
 * `apiKey:*`, unknown workspaces and keys are `not_found`. Records every user id it gets.
 */
function fakeApiKeys(calls: string[], queries: PageQuery[] = []): ApiKeysApi {
	const access = (userId: string, workspaceId: string) => {
		calls.push(userId);
		const role = ROLES[workspaceId];
		if (role === undefined) return { error: new AuthError('not_found', 'Workspace not found.'), ok: false as const };
		if (role === 'editor') return { error: new AuthError('forbidden', 'You cannot manage API keys in this workspace.'), ok: false as const };
		return undefined;
	};
	const keyFound = (keyId: string) => (keyId === KEY_ID ? undefined : { error: new AuthError('not_found', 'API key not found.'), ok: false as const });
	return {
		createWorkspaceApiKey: (userId, workspaceId) => Promise.resolve(access(userId, workspaceId) ?? { data: created, ok: true }),
		getWorkspaceRateLimit: (userId, workspaceId) => Promise.resolve(access(userId, workspaceId) ?? { data: { enabled: false }, ok: true }),
		listWorkspaceApiKeys: (userId, workspaceId) => Promise.resolve(access(userId, workspaceId) ?? { data: [summary], ok: true }),
		listWorkspaceApiKeysPage: (userId, workspaceId, query) => {
			queries.push(query);
			return Promise.resolve(access(userId, workspaceId) ?? { data: { items: [summary], nextCursor: null, total: 1 }, ok: true });
		},
		revokeWorkspaceApiKey: (userId, workspaceId, keyId) => Promise.resolve(access(userId, workspaceId) ?? keyFound(keyId) ?? { data: { id: keyId }, ok: true }),
		setApiKeyRateLimit: (userId, workspaceId, keyId, rateLimit) => Promise.resolve(access(userId, workspaceId) ?? keyFound(keyId) ?? { data: rateLimit, ok: true }),
		setWorkspaceRateLimit: (userId, workspaceId) => Promise.resolve(access(userId, workspaceId) ?? { error: new AuthError('database_error', 'insert failed: connection refused'), ok: false }),
	};
}

function setup(signedIn = true) {
	const calls: string[] = [];
	let refreshes = 0;
	const operations = apiKeyOperations({
		apiKeys: fakeApiKeys(calls),
		currentUser: () => Promise.resolve(signedIn ? { data: USER_ID, ok: true } : { error: new AuthError('unauthorized', 'You must be signed in.'), ok: false }),
		refresh: () => {
			refreshes += 1;
		},
	});
	return { calls, operations, refreshes: () => refreshes };
}

const input: CreateApiKeyInput = { expiration: { days: 30, kind: 'days' }, name: 'Production', scope: 'read' };

describe('api key operations', () => {
	test('create a key for the session user and return it once', async () => {
		const { calls, operations, refreshes } = setup();

		expect(await operations.create(WORKSPACE_ID, input)).toEqual({ data: created, ok: true });
		expect(calls).toEqual([USER_ID]);
		expect(refreshes()).toBe(1);
	});

	test('list keys without the key itself', async () => {
		const { operations } = setup();

		const listed = await operations.list(WORKSPACE_ID);

		expect(listed).toEqual({ data: [summary], ok: true });
		expect(JSON.stringify(listed)).not.toContain('tpl_full_secret');
	});

	test('list keys one page at a time with the parsed cursor and limit', async () => {
		const queries: PageQuery[] = [];
		const operations = apiKeyOperations({ apiKeys: fakeApiKeys([], queries), currentUser: () => Promise.resolve({ data: USER_ID, ok: true }), refresh: () => undefined });
		const cursor = { at: '2026-12-03 10:00:00.123456+00', id: KEY_ID };

		expect(await operations.listPage(WORKSPACE_ID)).toEqual({ data: { items: [summary], nextCursor: null, total: 1 }, ok: true });
		expect(await operations.listPage(WORKSPACE_ID, { cursor: encodeCursor(cursor), limit: 5 })).toMatchObject({ ok: true });
		expect(queries).toEqual([
			{ cursor: undefined, limit: 20 },
			{ cursor, limit: 5 },
		]);
		expect(await operations.listPage(WORKSPACE_ID, { cursor: 'not-a-cursor' })).toMatchObject({ error: { code: 'invalid_input' }, ok: false });
		expect(await operations.listPage(EDITOR_WORKSPACE_ID)).toMatchObject({ error: { code: 'forbidden' }, ok: false });
		expect(await operations.listPage(UNKNOWN_WORKSPACE_ID)).toMatchObject({ error: { code: 'not_found' }, ok: false });
	});

	test('revoke a key and refresh the page', async () => {
		const { operations, refreshes } = setup();

		expect(await operations.revoke(WORKSPACE_ID, KEY_ID)).toEqual({ data: { id: KEY_ID }, ok: true });
		expect(refreshes()).toBe(1);
	});

	test('only let owners and admins manage keys', async () => {
		const { operations, refreshes } = setup();

		for (const result of [
			await operations.create(EDITOR_WORKSPACE_ID, input),
			await operations.list(EDITOR_WORKSPACE_ID),
			await operations.revoke(EDITOR_WORKSPACE_ID, KEY_ID),
			await operations.setKeyRateLimit(EDITOR_WORKSPACE_ID, KEY_ID, { enabled: false }),
			await operations.setWorkspaceRateLimit(EDITOR_WORKSPACE_ID, { enabled: false }),
			await operations.getWorkspaceRateLimit(EDITOR_WORKSPACE_ID),
		]) {
			expect(result).toMatchObject({ error: { code: 'forbidden' }, ok: false });
		}
		expect(refreshes()).toBe(0);
	});

	test('return not_found for other workspaces and unknown keys', async () => {
		const { operations } = setup();

		expect(await operations.list(UNKNOWN_WORKSPACE_ID)).toMatchObject({ error: { code: 'not_found' }, ok: false });
		expect(await operations.revoke(WORKSPACE_ID, '22222222-2222-4222-8222-222222222222')).toMatchObject({ error: { code: 'not_found' }, ok: false });
	});

	test('return unauthorized without a session and never reach the package', async () => {
		const { calls, operations } = setup(false);

		expect(await operations.revoke(WORKSPACE_ID, KEY_ID)).toMatchObject({ error: { code: 'unauthorized' }, ok: false });
		expect(calls).toEqual([]);
	});

	test('reject arguments of the wrong shape with invalid_input', async () => {
		const { calls, operations } = setup();

		// Server Actions receive whatever the client sends; `Reflect.apply` sends a number where the types expect a string.
		expect(await Reflect.apply(operations.revoke, undefined, [WORKSPACE_ID, 42])).toMatchObject({ error: { code: 'invalid_input' }, ok: false });
		expect(calls).toEqual([]);
	});

	test('hide the message of server errors', async () => {
		const { operations, refreshes } = setup();

		expect(await operations.setWorkspaceRateLimit(WORKSPACE_ID, { enabled: true, maxRequests: 10, windowSeconds: 60 })).toEqual({
			error: { code: 'database_error', issues: [], message: SERVER_ERROR_MESSAGE },
			ok: false,
		});
		expect(refreshes()).toBe(0);
	});
});
