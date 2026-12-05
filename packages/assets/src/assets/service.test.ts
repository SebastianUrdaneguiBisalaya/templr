import { describe, expect, test } from 'bun:test';
import { type AuditEventInput, userActor } from '@templr/audit/events';
import type { Page, PageQuery } from '@templr/database/pagination';
import { type AssetsResult, failure, success } from '../errors';
import type { ObjectStorage, StoredObject, UploadPolicy } from '../storage/storage';
import type { AssetRecord, AssetRepository, AssetScope, NewAsset } from './repository';
import { MAX_ASSET_BYTES } from './schemas';
import { assetService } from './service';

const WORKSPACE_ID = '7c1e2d3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f';
const OTHER_WORKSPACE_ID = '9d8c7b6a-5f4e-4d3c-8b2a-1f0e9d8c7b6a';
const FOLDER_ID = '3a4b5c6d-7e8f-4a9b-8c0d-1e2f3a4b5c6d';
const OTHER_FOLDER_ID = '5c6d7e8f-9a0b-4c1d-8e2f-3a4b5c6d7e8f';
const NOW = new Date('2026-11-30T12:00:00Z');
const ACTOR = userActor('user-1');

/** The folders of the in-memory repository, by id: one in the workspace, one in another workspace. */
const FOLDERS: ReadonlyMap<string, string> = new Map([
	[FOLDER_ID, WORKSPACE_ID],
	[OTHER_FOLDER_ID, OTHER_WORKSPACE_ID],
]);

const inScope = (record: AssetRecord, scope: AssetScope) => scope === 'all' || record.folderId === scope.folderId;

/** An in-memory repository; like the real one, every lookup is filtered by workspace. */
function memoryRepository(): AssetRepository & { readonly records: Map<string, AssetRecord> } {
	const records = new Map<string, AssetRecord>();
	const owned = (workspaceId: string, assetId: string) => {
		const record = records.get(assetId);
		return record?.workspaceId === workspaceId ? record : null;
	};
	return {
		find: (workspaceId, assetId) => Promise.resolve(owned(workspaceId, assetId)),
		hasFolder: (workspaceId, folderId) => Promise.resolve(FOLDERS.get(folderId) === workspaceId),
		insert: (asset: NewAsset) => {
			const record: AssetRecord = { ...asset, createdAt: NOW, description: null, id: crypto.randomUUID(), status: 'pending' };
			records.set(record.id, record);
			return Promise.resolve(record);
		},
		listReady: (workspaceId, query: PageQuery, scope): Promise<Page<AssetRecord>> => {
			const items = [...records.values()].filter(record => record.workspaceId === workspaceId && record.status === 'ready' && inScope(record, scope)).slice(0, query.limit);
			return Promise.resolve({ items, nextCursor: null, total: items.length });
		},
		markReady: (workspaceId, assetId, sizeBytes) => {
			const record = owned(workspaceId, assetId);
			if (!record) return Promise.resolve(null);
			const ready: AssetRecord = { ...record, sizeBytes, status: 'ready' };
			records.set(assetId, ready);
			return Promise.resolve(ready);
		},
		records,
		remove: (workspaceId, assetId) => Promise.resolve(owned(workspaceId, assetId) !== null && records.delete(assetId)),
		update: (workspaceId, assetId, changes) => {
			const record = owned(workspaceId, assetId);
			if (!record) return Promise.resolve(null);
			const updated: AssetRecord = { ...record, ...changes };
			records.set(assetId, updated);
			return Promise.resolve(updated);
		},
	};
}

/** An in-memory bucket that records the signed policies. */
function memoryStorage() {
	const objects = new Map<string, StoredObject>();
	const policies: UploadPolicy[] = [];
	const storage: ObjectStorage = {
		delete: key => {
			objects.delete(key);
			return Promise.resolve();
		},
		head: key => Promise.resolve(objects.get(key) ?? null),
		presignUpload: policy => {
			policies.push(policy);
			return Promise.resolve({ fields: { key: policy.key }, url: 'https://bucket.example.com' });
		},
		put: object => {
			objects.set(object.key, { contentType: object.contentType, sizeBytes: object.body.byteLength });
			return Promise.resolve();
		},
		publicUrl: key => `https://cdn.example.com/${key}`,
	};
	return { objects, policies, storage };
}

function setup(configured: AssetsResult<true> = success(true)) {
	const repository = memoryRepository();
	const bucket = memoryStorage();
	const events: AuditEventInput[] = [];
	const service = assetService({
		now: () => NOW,
		record: event => {
			events.push(event);
			return Promise.resolve();
		},
		repository,
		storage: () => (configured.ok ? success(bucket.storage) : configured),
	});
	return { bucket, events, repository, service };
}

/** Starts an upload and puts the file in the bucket, as the browser would. */
async function upload(context: ReturnType<typeof setup>, stored: StoredObject = { contentType: 'image/png', sizeBytes: 2048 }, folderId?: string) {
	const created = await context.service.createUpload(WORKSPACE_ID, { contentType: 'image/png', folderId, sizeBytes: 2048 });
	if (!created.ok) throw created.error;
	const key = context.bucket.policies.at(-1)?.key ?? '';
	context.bucket.objects.set(key, stored);
	return created.data;
}

describe('createUpload', () => {
	test('signs an upload restricted to the key, the type and the declared size', async () => {
		const context = setup();

		const created = await context.service.createUpload(WORKSPACE_ID, { contentType: 'image/png', sizeBytes: 2048 });

		expect(created.ok).toBe(true);
		const [policy] = context.bucket.policies;
		expect(policy).toMatchObject({ contentType: 'image/png', expiresInSeconds: 300, maxBytes: 2048 });
		expect(policy?.key).toMatch(new RegExp(`^${WORKSPACE_ID}/[0-9a-f-]{36}\\.png$`));
		expect(created.data?.url).toBe(`https://cdn.example.com/${policy?.key}`);
		expect(created.data?.expiresAt).toEqual(new Date('2026-11-30T12:05:00Z'));
		expect(context.repository.records.get(created.data?.assetId ?? '')).toMatchObject({ status: 'pending', workspaceId: WORKSPACE_ID });
	});

	test('rejects other types, empty files and files over the limit', async () => {
		const { service } = setup();

		for (const input of [
			{ contentType: 'image/svg+xml', sizeBytes: 100 },
			{ contentType: 'application/pdf', sizeBytes: 100 },
			{ contentType: 'image/png', sizeBytes: 0 },
			{ contentType: 'image/png', sizeBytes: MAX_ASSET_BYTES + 1 },
		]) {
			// The input type only lists valid types; clients may send anything.
			expect((await Reflect.apply(service.createUpload, undefined, [WORKSPACE_ID, input])).error?.code).toBe('invalid_input');
		}
	});

	test('records the folder and the size in pixels', async () => {
		const context = setup();

		const created = await context.service.createUpload(WORKSPACE_ID, { contentType: 'image/png', folderId: FOLDER_ID, height: 300, sizeBytes: 2048, width: 600 });

		expect(context.repository.records.get(created.data?.assetId ?? '')).toMatchObject({ description: null, folderId: FOLDER_ID, height: 300, width: 600 });
	});

	test('uploads to the root without a folder, and rejects folders of other workspaces', async () => {
		const context = setup();

		const root = await context.service.createUpload(WORKSPACE_ID, { contentType: 'image/png', sizeBytes: 10 });

		expect(context.repository.records.get(root.data?.assetId ?? '')).toMatchObject({ folderId: null, height: null, width: null });
		expect((await context.service.createUpload(WORKSPACE_ID, { contentType: 'image/png', folderId: OTHER_FOLDER_ID, sizeBytes: 10 })).error?.code).toBe('not_found');
		expect(context.repository.records.size).toBe(1);
	});

	test('rejects sizes in pixels that are not whole positive numbers', async () => {
		const { service } = setup();

		for (const size of [{ width: 0 }, { height: -1 }, { width: 1.5 }, { height: 20_001 }]) {
			expect((await service.createUpload(WORKSPACE_ID, { contentType: 'image/png', sizeBytes: 10, ...size })).error?.code).toBe('invalid_input');
		}
	});

	test('reports a missing bucket configuration', async () => {
		const { service } = setup(failure('storage_not_configured', 'Image uploads are not configured on this instance.'));

		expect((await service.createUpload(WORKSPACE_ID, { contentType: 'image/png', sizeBytes: 10 })).error?.code).toBe('storage_not_configured');
	});
});

describe('confirmUpload', () => {
	test('marks the asset ready with the stored size', async () => {
		const context = setup();
		const created = await upload(context, { contentType: 'image/png', sizeBytes: 1500 });

		const confirmed = await context.service.confirmUpload(WORKSPACE_ID, created.assetId, ACTOR);

		expect(confirmed.data).toMatchObject({ id: created.assetId, sizeBytes: 1500, url: created.url });
		expect(context.events).toEqual([{ action: 'asset.uploaded', actor: ACTOR, metadata: { contentType: 'image/png', sizeBytes: 1500 }, resourceId: created.assetId, workspaceId: WORKSPACE_ID }]);
		expect((await context.service.confirmUpload(WORKSPACE_ID, created.assetId, ACTOR)).ok).toBe(true);
	});

	test('fails with upload_missing before the file is in the bucket', async () => {
		const context = setup();
		const created = await context.service.createUpload(WORKSPACE_ID, { contentType: 'image/png', sizeBytes: 10 });

		expect((await context.service.confirmUpload(WORKSPACE_ID, created.data?.assetId ?? '', ACTOR)).error?.code).toBe('upload_missing');
	});

	test('deletes an object that does not match the declared image', async () => {
		const context = setup();
		const created = await upload(context, { contentType: 'text/html', sizeBytes: 100 });

		expect((await context.service.confirmUpload(WORKSPACE_ID, created.assetId, ACTOR)).error?.code).toBe('invalid_input');
		expect(context.bucket.objects.size).toBe(0);
	});

	test('returns not_found for assets of other workspaces and malformed ids', async () => {
		const context = setup();
		const created = await upload(context);

		expect((await context.service.confirmUpload(OTHER_WORKSPACE_ID, created.assetId, ACTOR)).error?.code).toBe('not_found');
		expect((await context.service.confirmUpload(WORKSPACE_ID, 'nope', ACTOR)).error?.code).toBe('not_found');
	});
});

describe('list and remove', () => {
	test('list only confirmed images of the workspace with their public URL', async () => {
		const context = setup();
		const created = await upload(context);
		await context.service.createUpload(WORKSPACE_ID, { contentType: 'image/jpeg', sizeBytes: 10 });
		await context.service.confirmUpload(WORKSPACE_ID, created.assetId, ACTOR);

		const page = await context.service.list(WORKSPACE_ID, { limit: 20 });

		expect(page.data?.items.map(asset => asset.url)).toEqual([created.url]);
		expect((await context.service.list(OTHER_WORKSPACE_ID, { limit: 20 })).data?.items).toEqual([]);
	});

	test('remove deletes the object and the record, only in the owning workspace', async () => {
		const context = setup();
		const created = await upload(context);

		expect((await context.service.remove(OTHER_WORKSPACE_ID, created.assetId, ACTOR)).error?.code).toBe('not_found');
		expect(await context.service.remove(WORKSPACE_ID, created.assetId, ACTOR)).toEqual({ data: { id: created.assetId }, ok: true });
		expect(context.bucket.objects.size).toBe(0);
		expect(context.repository.records.size).toBe(0);
		expect(context.events.map(event => event.action)).toEqual(['asset.deleted']);
	});
	test('records the file name in the audit log when the upload has one', async () => {
		const context = setup();
		const created = await context.service.createUpload(WORKSPACE_ID, { contentType: 'image/png', name: '  logo.png ', sizeBytes: 2048 });
		if (!created.ok) throw created.error;
		context.bucket.objects.set(context.bucket.policies.at(-1)?.key ?? '', { contentType: 'image/png', sizeBytes: 2048 });

		await context.service.confirmUpload(WORKSPACE_ID, created.data.assetId, ACTOR);
		await context.service.remove(WORKSPACE_ID, created.data.assetId, ACTOR);

		expect(context.events.map(event => event.metadata)).toEqual([{ contentType: 'image/png', name: 'logo.png', sizeBytes: 2048 }, { name: 'logo.png' }]);
	});
});

describe('folders and descriptions', () => {
	/** Uploads and confirms an image, in a folder or at the root. */
	async function ready(context: ReturnType<typeof setup>, folderId?: string) {
		const created = await upload(context, undefined, folderId);
		await context.service.confirmUpload(WORKSPACE_ID, created.assetId, ACTOR);
		return created;
	}

	test('list every image, the root or one folder', async () => {
		const context = setup();
		const atRoot = await ready(context);
		const inFolder = await ready(context, FOLDER_ID);

		const urls = async (scope?: AssetScope) => (await context.service.list(WORKSPACE_ID, { limit: 20 }, scope)).data?.items.map(asset => asset.url);

		expect(await urls()).toEqual([atRoot.url, inFolder.url]);
		expect(await urls({ folderId: null })).toEqual([atRoot.url]);
		expect(await urls({ folderId: FOLDER_ID })).toEqual([inFolder.url]);
	});

	test('list returns not_found for folders of other workspaces and malformed ids', async () => {
		const { service } = setup();

		expect((await service.list(WORKSPACE_ID, { limit: 20 }, { folderId: OTHER_FOLDER_ID })).error?.code).toBe('not_found');
		expect((await service.list(WORKSPACE_ID, { limit: 20 }, { folderId: 'nope' })).error?.code).toBe('not_found');
	});

	test('update describes an image and moves it between folders', async () => {
		const context = setup();
		const created = await ready(context);

		const described = await context.service.update(WORKSPACE_ID, created.assetId, { description: '  Red sneakers on a white background ', folderId: FOLDER_ID });
		expect(described.data).toMatchObject({ description: 'Red sneakers on a white background', folderId: FOLDER_ID });

		const moved = await context.service.update(WORKSPACE_ID, created.assetId, { folderId: null });
		expect(moved.data).toMatchObject({ description: 'Red sneakers on a white background', folderId: null });

		const cleared = await context.service.update(WORKSPACE_ID, created.assetId, { description: '' });
		expect(cleared.data?.description).toBeNull();
	});

	test('update rejects empty changes, long descriptions and foreign folders and images', async () => {
		const context = setup();
		const created = await ready(context);

		expect((await context.service.update(WORKSPACE_ID, created.assetId, {})).error?.code).toBe('invalid_input');
		expect((await context.service.update(WORKSPACE_ID, created.assetId, { description: 'x'.repeat(501) })).error?.code).toBe('invalid_input');
		expect((await context.service.update(WORKSPACE_ID, created.assetId, { folderId: OTHER_FOLDER_ID })).error?.code).toBe('not_found');
		expect((await context.service.update(OTHER_WORKSPACE_ID, created.assetId, { description: 'Logo' })).error?.code).toBe('not_found');
		expect(context.repository.records.get(created.assetId)).toMatchObject({ description: null, folderId: null });
	});
});
