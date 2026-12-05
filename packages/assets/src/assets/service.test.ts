import { describe, expect, test } from 'bun:test';
import { type AuditEventInput, userActor } from '@templr/audit/events';
import type { Page, PageQuery } from '@templr/database/pagination';
import sharp from 'sharp';
import { type AssetsResult, failure, success } from '../errors';
import type { RemoteImage } from '../remote/download';
import type { ObjectContent, ObjectStorage, UploadPolicy } from '../storage/storage';
import type { AssetRecord, AssetRepository, AssetScope, NewAsset } from './repository';
import { MAX_ASSET_BYTES } from './schemas';
import { assetService } from './service';

const WORKSPACE_ID = '7c1e2d3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f';
const OTHER_WORKSPACE_ID = '9d8c7b6a-5f4e-4d3c-8b2a-1f0e9d8c7b6a';
const FOLDER_ID = '3a4b5c6d-7e8f-4a9b-8c0d-1e2f3a4b5c6d';
const OTHER_FOLDER_ID = '5c6d7e8f-9a0b-4c1d-8e2f-3a4b5c6d7e8f';
const NOW = new Date('2026-11-30T12:00:00Z');
const ACTOR = userActor('user-1');

/** A 600 × 300 PNG and a 40 × 80 JPEG, made locally. */
const PNG = new Uint8Array(
	await sharp({ create: { background: '#ff0000', channels: 3, height: 300, width: 600 } })
		.png()
		.toBuffer()
);
const JPEG = new Uint8Array(
	await sharp({ create: { background: '#0000ff', channels: 3, height: 80, width: 40 } })
		.jpeg()
		.toBuffer()
);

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
			const record: AssetRecord = { ...asset, createdAt: NOW, description: asset.description ?? null, height: null, id: crypto.randomUUID(), previewKey: null, status: 'pending', width: null };
			records.set(record.id, record);
			return Promise.resolve(record);
		},
		listReady: (workspaceId, query: PageQuery, scope, search): Promise<Page<AssetRecord>> => {
			const matches = (record: AssetRecord) => search === undefined || [record.name, record.description].some(text => text?.toLowerCase().includes(search.toLowerCase()));
			const items = [...records.values()].filter(record => record.workspaceId === workspaceId && record.status === 'ready' && inScope(record, scope) && matches(record)).slice(0, query.limit);
			return Promise.resolve({ items, nextCursor: null, total: items.length });
		},
		markReady: (workspaceId, assetId, changes) => {
			const record = owned(workspaceId, assetId);
			if (!record) return Promise.resolve(null);
			const ready: AssetRecord = { ...record, ...changes, status: 'ready' };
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
	const objects = new Map<string, ObjectContent>();
	const policies: UploadPolicy[] = [];
	const storage: ObjectStorage = {
		delete: key => {
			objects.delete(key);
			return Promise.resolve();
		},
		get: key => Promise.resolve(objects.get(key) ?? null),
		head: key => {
			const object = objects.get(key);
			return Promise.resolve(object ? { contentType: object.contentType, sizeBytes: object.body.byteLength } : null);
		},
		presignUpload: policy => {
			policies.push(policy);
			return Promise.resolve({ fields: { key: policy.key }, url: 'https://bucket.example.com' });
		},
		put: object => {
			objects.set(object.key, { body: object.body, contentType: object.contentType });
			return Promise.resolve();
		},
		publicUrl: key => `https://cdn.example.com/${key}`,
	};
	return { objects, policies, storage };
}

/** The fake downloads, by URL; any other URL is refused. */
const DOWNLOADS: ReadonlyMap<string, RemoteImage> = new Map([
	['https://images.example.com/hero.png', { bytes: PNG, name: 'hero.png' }],
	['https://images.example.com/page.html', { bytes: new TextEncoder().encode('<html></html>'), name: 'page.html' }],
]);

function setup(configured: AssetsResult<true> = success(true)) {
	const repository = memoryRepository();
	const bucket = memoryStorage();
	const events: AuditEventInput[] = [];
	const service = assetService({
		download: url => {
			const image = DOWNLOADS.get(url);
			return Promise.resolve(image ? success(image) : failure('invalid_input', 'The URL must point to a public address.'));
		},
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
async function upload(context: ReturnType<typeof setup>, stored: ObjectContent = { body: PNG, contentType: 'image/png' }, folderId?: string) {
	const created = await context.service.createUpload(WORKSPACE_ID, { contentType: 'image/png', folderId, sizeBytes: stored.body.byteLength });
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

	test('records the folder and ignores sizes in pixels sent by the client', async () => {
		const context = setup();
		const input = { contentType: 'image/png', folderId: FOLDER_ID, height: 300, sizeBytes: 2048, width: 600 } as const;

		// The input type has no sizes in pixels; older clients may still send them.
		const created = await Reflect.apply(context.service.createUpload, undefined, [WORKSPACE_ID, input]);

		expect(context.repository.records.get(created.data?.assetId ?? '')).toMatchObject({ description: null, folderId: FOLDER_ID, height: null, width: null });
	});

	test('uploads to the root without a folder, and rejects folders of other workspaces', async () => {
		const context = setup();

		const root = await context.service.createUpload(WORKSPACE_ID, { contentType: 'image/png', sizeBytes: 10 });

		expect(context.repository.records.get(root.data?.assetId ?? '')).toMatchObject({ folderId: null, height: null, width: null });
		expect((await context.service.createUpload(WORKSPACE_ID, { contentType: 'image/png', folderId: OTHER_FOLDER_ID, sizeBytes: 10 })).error?.code).toBe('not_found');
		expect(context.repository.records.size).toBe(1);
	});

	test('reports a missing bucket configuration', async () => {
		const { service } = setup(failure('storage_not_configured', 'Image uploads are not configured on this instance.'));

		expect((await service.createUpload(WORKSPACE_ID, { contentType: 'image/png', sizeBytes: 10 })).error?.code).toBe('storage_not_configured');
	});
});

describe('confirmUpload', () => {
	test('marks the asset ready with the stored size and the size in pixels read from the file', async () => {
		const context = setup();
		const created = await upload(context);

		const confirmed = await context.service.confirmUpload(WORKSPACE_ID, created.assetId, ACTOR);

		expect(confirmed.data).toMatchObject({ height: 300, id: created.assetId, sizeBytes: PNG.byteLength, url: created.url, width: 600 });
		expect(context.events).toEqual([
			{ action: 'asset.uploaded', actor: ACTOR, metadata: { contentType: 'image/png', sizeBytes: PNG.byteLength }, resourceId: created.assetId, workspaceId: WORKSPACE_ID },
		]);
		expect((await context.service.confirmUpload(WORKSPACE_ID, created.assetId, ACTOR)).ok).toBe(true);
		expect(context.events).toHaveLength(1);
	});

	test('stores a WebP preview of at most 256 pixels next to the image', async () => {
		const context = setup();
		const created = await upload(context);

		const confirmed = await context.service.confirmUpload(WORKSPACE_ID, created.assetId, ACTOR);

		const key = created.url.replace('https://cdn.example.com/', '').replace(/\.png$/, '.preview.webp');
		expect(confirmed.data?.previewUrl).toBe(`https://cdn.example.com/${key}`);
		const preview = context.bucket.objects.get(key);
		expect(preview?.contentType).toBe('image/webp');
		expect(await sharp(preview?.body).metadata()).toMatchObject({ format: 'webp', height: 128, width: 256 });
	});

	test('deletes a file whose bytes are not the declared image', async () => {
		const context = setup();
		const jpegAsPng = await upload(context, { body: JPEG, contentType: 'image/png' });
		const notAnImage = await upload(context, { body: new TextEncoder().encode('not an image'), contentType: 'image/png' });

		expect((await context.service.confirmUpload(WORKSPACE_ID, jpegAsPng.assetId, ACTOR)).error?.code).toBe('invalid_input');
		expect((await context.service.confirmUpload(WORKSPACE_ID, notAnImage.assetId, ACTOR)).error?.code).toBe('invalid_input');
		expect(context.bucket.objects.size).toBe(0);
		expect(context.events).toEqual([]);
	});

	test('fails with upload_missing before the file is in the bucket', async () => {
		const context = setup();
		const created = await context.service.createUpload(WORKSPACE_ID, { contentType: 'image/png', sizeBytes: 10 });

		expect((await context.service.confirmUpload(WORKSPACE_ID, created.data?.assetId ?? '', ACTOR)).error?.code).toBe('upload_missing');
	});

	test('deletes an object that does not match the declared image', async () => {
		const context = setup();
		const created = await upload(context, { body: PNG, contentType: 'text/html' });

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

describe('preview', () => {
	test('reads the stored preview of a confirmed image', async () => {
		const context = setup();
		const created = await upload(context);
		await context.service.confirmUpload(WORKSPACE_ID, created.assetId, ACTOR);

		const preview = await context.service.preview(WORKSPACE_ID, created.assetId);

		expect(preview.data?.contentType).toBe('image/webp');
		expect(await sharp(preview.data?.body).metadata()).toMatchObject({ format: 'webp', height: 128, width: 256 });
	});

	test('makes a preview without storing it for images confirmed before previews existed', async () => {
		const context = setup();
		const created = await upload(context);
		const record = context.repository.records.get(created.assetId);
		if (!record) throw new Error('The upload was not recorded.');
		context.repository.records.set(created.assetId, { ...record, status: 'ready' });

		const preview = await context.service.preview(WORKSPACE_ID, created.assetId);

		expect(await sharp(preview.data?.body).metadata()).toMatchObject({ format: 'webp', height: 128, width: 256 });
		expect(context.bucket.objects.size).toBe(1);
	});

	test('returns not_found for pending images, other workspaces and malformed ids', async () => {
		const context = setup();
		const created = await upload(context);

		expect((await context.service.preview(WORKSPACE_ID, created.assetId)).error?.code).toBe('not_found');
		await context.service.confirmUpload(WORKSPACE_ID, created.assetId, ACTOR);
		expect((await context.service.preview(OTHER_WORKSPACE_ID, created.assetId)).error?.code).toBe('not_found');
		expect((await context.service.preview(WORKSPACE_ID, 'nope')).error?.code).toBe('not_found');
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

	test('remove deletes the object, its preview and the record, only in the owning workspace', async () => {
		const context = setup();
		const created = await upload(context);
		await context.service.confirmUpload(WORKSPACE_ID, created.assetId, ACTOR);
		context.events.length = 0;

		expect((await context.service.remove(OTHER_WORKSPACE_ID, created.assetId, ACTOR)).error?.code).toBe('not_found');
		expect(await context.service.remove(WORKSPACE_ID, created.assetId, ACTOR)).toEqual({ data: { id: created.assetId }, ok: true });
		expect(context.bucket.objects.size).toBe(0);
		expect(context.repository.records.size).toBe(0);
		expect(context.events.map(event => event.action)).toEqual(['asset.deleted']);
	});
	test('records the file name in the audit log when the upload has one', async () => {
		const context = setup();
		const created = await context.service.createUpload(WORKSPACE_ID, { contentType: 'image/png', name: '  logo.png ', sizeBytes: PNG.byteLength });
		if (!created.ok) throw created.error;
		context.bucket.objects.set(context.bucket.policies.at(-1)?.key ?? '', { body: PNG, contentType: 'image/png' });

		await context.service.confirmUpload(WORKSPACE_ID, created.data.assetId, ACTOR);
		await context.service.remove(WORKSPACE_ID, created.data.assetId, ACTOR);

		expect(context.events.map(event => event.metadata)).toEqual([{ contentType: 'image/png', name: 'logo.png', sizeBytes: PNG.byteLength }, { name: 'logo.png' }]);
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

	test('list searches the name and the description, whatever their case', async () => {
		const context = setup();
		const logo = await ready(context);
		const hero = await ready(context, FOLDER_ID);
		await context.service.update(WORKSPACE_ID, logo.assetId, { description: 'Company LOGO in red' });
		const heroRecord = context.repository.records.get(hero.assetId);
		if (heroRecord) context.repository.records.set(hero.assetId, { ...heroRecord, name: 'summer-hero.png' });

		const found = async (search: string, scope?: AssetScope) => (await context.service.list(WORKSPACE_ID, { limit: 20 }, scope, search)).data?.items.map(asset => asset.id);

		expect(await found('logo')).toEqual([logo.assetId]);
		expect(await found('HERO')).toEqual([hero.assetId]);
		expect(await found('hero', { folderId: null })).toEqual([]);
		expect(await found('   ')).toHaveLength(2);
		expect((await context.service.list(WORKSPACE_ID, { limit: 20 }, 'all', 'x'.repeat(101))).error?.code).toBe('invalid_input');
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

describe('importImage', () => {
	/** Downloads a fake URL and stores it. */
	async function importFrom(context: ReturnType<typeof setup>, url: string, input: { readonly description?: string; readonly folderId?: string; readonly name?: string } = {}) {
		const image = await context.service.download(url);
		if (!image.ok) return image;
		return await context.service.importImage(WORKSPACE_ID, image.data, { url, ...input }, ACTOR);
	}

	test('stores a downloaded image with its type, size in pixels and preview read from the bytes', async () => {
		const context = setup();

		const imported = await importFrom(context, 'https://images.example.com/hero.png', { description: ' Hero ', folderId: FOLDER_ID });

		expect(imported.data).toMatchObject({ contentType: 'image/png', description: 'Hero', folderId: FOLDER_ID, height: 300, name: 'hero.png', sizeBytes: PNG.byteLength, width: 600 });
		expect(imported.data?.previewUrl).toMatch(/\.preview\.webp$/);
		expect(context.bucket.objects.size).toBe(2);
		expect(context.events.map(event => event.action)).toEqual(['asset.uploaded']);
		expect((await context.service.list(WORKSPACE_ID, { limit: 20 }, { folderId: FOLDER_ID })).data?.items.map(asset => asset.id)).toEqual([imported.data?.id ?? '']);
	});

	test('keeps a given file name over the one of the URL', async () => {
		const context = setup();

		expect((await importFrom(context, 'https://images.example.com/hero.png', { name: 'banner.png' })).data?.name).toBe('banner.png');
	});

	test('refuses what is not an image, refused URLs and folders of other workspaces, storing nothing', async () => {
		const context = setup();

		expect((await importFrom(context, 'https://images.example.com/page.html')).error?.code).toBe('invalid_input');
		expect((await importFrom(context, 'http://169.254.169.254/latest/meta-data')).error?.code).toBe('invalid_input');
		expect((await importFrom(context, 'https://images.example.com/hero.png', { folderId: OTHER_FOLDER_ID })).error?.code).toBe('not_found');
		expect(context.repository.records.size).toBe(0);
		expect(context.bucket.objects.size).toBe(0);
	});
});
