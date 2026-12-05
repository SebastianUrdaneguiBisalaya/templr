import { describe, expect, test } from 'bun:test';
import type { Asset, AssetUpload } from '@templr/assets';
import { AssetsError } from '@templr/assets/errors';
import { AuthError } from '@templr/auth/errors';
import { fakeQuotas } from '../actions/fake-quotas';
import { SERVER_ERROR_MESSAGE } from '../actions/result';
import { type AssetOperationsDeps, type AssetsApi, assetOperations } from './operations';

const USER_ID = 'user-from-session';
const WORKSPACE_ID = '7c1e2d3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f';
const VIEWER_WORKSPACE_ID = '9d8c7b6a-5f4e-4d3c-8b2a-1f0e9d8c7b6a';
const ASSET_ID = '0b6f1c2e-6a3e-4d1a-9f3e-2b1d4c5e6f70';

const ROLES: Readonly<Record<string, 'editor' | 'viewer'>> = { [VIEWER_WORKSPACE_ID]: 'viewer', [WORKSPACE_ID]: 'editor' };

const asset: Asset = {
	contentType: 'image/png',
	createdAt: new Date('2026-11-30T00:00:00Z'),
	id: ASSET_ID,
	name: 'logo.png',
	sizeBytes: 2048,
	url: 'https://cdn.example.com/w/a.png',
	workspaceId: WORKSPACE_ID,
};
const upload: AssetUpload = { assetId: ASSET_ID, expiresAt: new Date('2026-11-30T00:05:00Z'), upload: { fields: { key: 'w/a.png' }, url: 'https://bucket.example.com' }, url: asset.url };

const fail = (code: 'forbidden' | 'not_found' | 'storage_error', message: string) => ({ error: new AssetsError(code, message), ok: false as const });

/** A fake `@templr/assets` that mirrors its rules: viewers only list, unknown workspaces are `not_found`. */
function fakeAssets(calls: string[]): AssetsApi {
	const access = (userId: string, workspaceId: string, write: boolean) => {
		calls.push(userId);
		const role = ROLES[workspaceId];
		if (role === undefined) return fail('not_found', 'Workspace not found.');
		if (write && role === 'viewer') return fail('forbidden', 'You do not have permission to do this.');
		return undefined;
	};
	return {
		confirmAssetUpload: (userId, workspaceId) => Promise.resolve(access(userId, workspaceId, true) ?? { data: asset, ok: true }),
		createAssetUpload: (userId, workspaceId) => Promise.resolve(access(userId, workspaceId, true) ?? { data: upload, ok: true }),
		deleteAsset: (userId, workspaceId) => Promise.resolve(access(userId, workspaceId, true) ?? fail('storage_error', 'DeleteObject failed: AccessDenied for arn:aws:s3:::bucket')),
		listAssets: (userId, workspaceId) => Promise.resolve(access(userId, workspaceId, false) ?? { data: { items: [asset], nextCursor: null, total: 1 }, ok: true }),
	};
}

function setup(signedIn = true, quotas: AssetOperationsDeps['quotas'] = null) {
	const calls: string[] = [];
	let refreshes = 0;
	const operations = assetOperations({
		quotas,
		assets: fakeAssets(calls),
		currentUser: () => Promise.resolve(signedIn ? { data: USER_ID, ok: true } : { error: new AuthError('unauthorized', 'You must be signed in.'), ok: false }),
		refresh: () => {
			refreshes += 1;
		},
	});
	return { calls, operations, refreshes: () => refreshes };
}

describe('asset operations', () => {
	test('start an upload without refreshing, and refresh once it is confirmed', async () => {
		const { calls, operations, refreshes } = setup();

		expect(await operations.createUpload(WORKSPACE_ID, { contentType: 'image/png', sizeBytes: 2048 })).toEqual({ data: upload, ok: true });
		expect(refreshes()).toBe(0);
		expect(await operations.confirmUpload(WORKSPACE_ID, ASSET_ID)).toEqual({ data: asset, ok: true });
		expect(refreshes()).toBe(1);
		expect(calls).toEqual([USER_ID, USER_ID]);
	});

	test('let viewers list images but not upload or delete them', async () => {
		const { operations } = setup();

		expect(await operations.list(VIEWER_WORKSPACE_ID)).toMatchObject({ data: { items: [asset] }, ok: true });
		for (const result of [
			await operations.createUpload(VIEWER_WORKSPACE_ID, { contentType: 'image/png', sizeBytes: 10 }),
			await operations.confirmUpload(VIEWER_WORKSPACE_ID, ASSET_ID),
			await operations.delete(VIEWER_WORKSPACE_ID, ASSET_ID),
		]) {
			expect(result).toMatchObject({ error: { code: 'forbidden' }, ok: false });
		}
	});

	test('hide the message of storage errors', async () => {
		const { operations, refreshes } = setup();

		expect(await operations.delete(WORKSPACE_ID, ASSET_ID)).toEqual({ error: { code: 'storage_error', issues: [], message: SERVER_ERROR_MESSAGE }, ok: false });
		expect(refreshes()).toBe(0);
	});

	test('return unauthorized without a session and never reach the package', async () => {
		const { calls, operations } = setup(false);

		expect(await operations.list(WORKSPACE_ID)).toMatchObject({ error: { code: 'unauthorized' }, ok: false });
		expect(calls).toEqual([]);
	});

	test('reject a bad page query with invalid_input', async () => {
		const { calls, operations } = setup();

		expect(await operations.list(WORKSPACE_ID, { limit: 0 })).toMatchObject({ error: { code: 'invalid_input' }, ok: false });
		expect(calls).toEqual([]);
	});
});

describe('storage quota', () => {
	test('an upload checks the storage quota with its size', async () => {
		const { calls, quotas } = fakeQuotas();
		const { operations } = setup(true, quotas);

		expect(await operations.createUpload(WORKSPACE_ID, { contentType: 'image/png', sizeBytes: 2048 })).toEqual({ data: upload, ok: true });
		expect(calls).toEqual([{ caller: { userId: USER_ID }, check: 'checkStorage', sizeBytes: 2048, subject: WORKSPACE_ID }]);
	});

	test('over the quota the upload does not start', async () => {
		const { quotas } = fakeQuotas({ exceeded: ['checkStorage'] });
		const { calls, operations } = setup(true, quotas);

		expect(await operations.createUpload(WORKSPACE_ID, { contentType: 'image/png', sizeBytes: 2048 })).toMatchObject({ error: { code: 'quota_exceeded' }, ok: false });
		expect(calls).toEqual([]);
	});
});
