import { describe, expect, test } from 'bun:test';
import type { Asset, AssetFolder, AssetScope, AssetUpload } from '@templr/assets';
import { AssetsError } from '@templr/assets/errors';
import { AuthError } from '@templr/auth/errors';
import { fakeQuotas } from '../actions/fake-quotas';
import { SERVER_ERROR_MESSAGE } from '../actions/result';
import { type AssetOperationsDeps, type AssetsApi, assetOperations } from './operations';

const USER_ID = 'user-from-session';
const WORKSPACE_ID = '7c1e2d3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f';
const VIEWER_WORKSPACE_ID = '9d8c7b6a-5f4e-4d3c-8b2a-1f0e9d8c7b6a';
const ASSET_ID = '0b6f1c2e-6a3e-4d1a-9f3e-2b1d4c5e6f70';
const FOLDER_ID = '3a4b5c6d-7e8f-4a9b-8c0d-1e2f3a4b5c6d';

const ROLES: Readonly<Record<string, 'editor' | 'viewer'>> = { [VIEWER_WORKSPACE_ID]: 'viewer', [WORKSPACE_ID]: 'editor' };

const asset: Asset = {
	contentType: 'image/png',
	createdAt: new Date('2026-11-30T00:00:00Z'),
	description: null,
	folderId: null,
	height: 64,
	id: ASSET_ID,
	name: 'logo.png',
	previewUrl: 'https://cdn.example.com/w/a.preview.webp',
	sizeBytes: 2048,
	url: 'https://cdn.example.com/w/a.png',
	width: 128,
	workspaceId: WORKSPACE_ID,
};
const folder: AssetFolder = { assetCount: 0, createdAt: new Date('2026-11-30T00:00:00Z'), id: FOLDER_ID, name: 'Sales', updatedAt: new Date('2026-11-30T00:00:00Z'), workspaceId: WORKSPACE_ID };
const upload: AssetUpload = { assetId: ASSET_ID, expiresAt: new Date('2026-11-30T00:05:00Z'), upload: { fields: { key: 'w/a.png' }, url: 'https://bucket.example.com' }, url: asset.url };

const fail = (code: 'forbidden' | 'not_found' | 'storage_error', message: string) => ({ error: new AssetsError(code, message), ok: false as const });

/** A fake `@templr/assets` that mirrors its rules: viewers only list, unknown workspaces are `not_found`. Scopes of image lists are recorded. */
function fakeAssets(calls: string[], scopes: AssetScope[] = []): AssetsApi {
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
		createAssetFolder: (userId, workspaceId) => Promise.resolve(access(userId, workspaceId, true) ?? { data: folder, ok: true }),
		deleteAssetFolder: (userId, workspaceId) => Promise.resolve(access(userId, workspaceId, true) ?? { data: { deletedAssets: 2, id: FOLDER_ID }, ok: true }),
		getAssetFolder: (userId, workspaceId) => Promise.resolve(access(userId, workspaceId, false) ?? { data: folder, ok: true }),
		listAssetFolders: (userId, workspaceId) => Promise.resolve(access(userId, workspaceId, false) ?? { data: [folder], ok: true }),
		listAssets: (userId, workspaceId, _query, scope = 'all') => {
			scopes.push(scope);
			return Promise.resolve(access(userId, workspaceId, false) ?? { data: { items: [asset], nextCursor: null, total: 1 }, ok: true });
		},
		renameAssetFolder: (userId, workspaceId) => Promise.resolve(access(userId, workspaceId, true) ?? { data: folder, ok: true }),
		updateAsset: (userId, workspaceId) => Promise.resolve(access(userId, workspaceId, true) ?? { data: { ...asset, folderId: FOLDER_ID }, ok: true }),
	};
}

function setup(signedIn = true, quotas: AssetOperationsDeps['quotas'] = null) {
	const calls: string[] = [];
	const scopes: AssetScope[] = [];
	let refreshes = 0;
	const operations = assetOperations({
		quotas,
		assets: fakeAssets(calls, scopes),
		currentUser: () => Promise.resolve(signedIn ? { data: USER_ID, ok: true } : { error: new AuthError('unauthorized', 'You must be signed in.'), ok: false }),
		refresh: () => {
			refreshes += 1;
		},
	});
	return { calls, operations, refreshes: () => refreshes, scopes };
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

describe('folders', () => {
	test('list every image, the root or one folder', async () => {
		const { operations, scopes } = setup();

		await operations.list(WORKSPACE_ID);
		await operations.list(WORKSPACE_ID, {}, null);
		await operations.list(WORKSPACE_ID, {}, FOLDER_ID);

		expect(scopes).toEqual(['all', { folderId: null }, { folderId: FOLDER_ID }]);
	});

	test('create, rename and delete folders and move images, refreshing after each change', async () => {
		const { operations, refreshes } = setup();

		expect(await operations.createFolder(WORKSPACE_ID, { name: 'Sales' })).toEqual({ data: folder, ok: true });
		expect(await operations.renameFolder(WORKSPACE_ID, FOLDER_ID, { name: 'Sales' })).toEqual({ data: folder, ok: true });
		expect(await operations.update(WORKSPACE_ID, ASSET_ID, { folderId: FOLDER_ID })).toMatchObject({ data: { folderId: FOLDER_ID }, ok: true });
		expect(await operations.deleteFolder(WORKSPACE_ID, FOLDER_ID)).toEqual({ data: { deletedAssets: 2, id: FOLDER_ID }, ok: true });
		expect(refreshes()).toBe(4);
	});

	test('let viewers read folders but not change them or move images', async () => {
		const { operations, refreshes } = setup();

		expect(await operations.listFolders(VIEWER_WORKSPACE_ID)).toEqual({ data: [folder], ok: true });
		expect(await operations.getFolder(VIEWER_WORKSPACE_ID, FOLDER_ID)).toEqual({ data: folder, ok: true });
		for (const result of [
			await operations.createFolder(VIEWER_WORKSPACE_ID, { name: 'Sales' }),
			await operations.renameFolder(VIEWER_WORKSPACE_ID, FOLDER_ID, { name: 'Sales' }),
			await operations.deleteFolder(VIEWER_WORKSPACE_ID, FOLDER_ID),
			await operations.update(VIEWER_WORKSPACE_ID, ASSET_ID, { description: 'Logo' }),
		]) {
			expect(result).toMatchObject({ error: { code: 'forbidden' }, ok: false });
		}
		expect(refreshes()).toBe(0);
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
