import { describe, expect, test } from 'bun:test';
import { type AuditEventInput, userActor } from '@templr/audit/events';
import type { AssetRecord } from '../assets/repository';
import { type AssetsResult, failure, success } from '../errors';
import type { ObjectStorage } from '../storage/storage';
import type { AssetFolderRecord, AssetFolderRepository } from './repository';
import { assetFolderService } from './service';

const WORKSPACE_ID = '7c1e2d3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f';
const OTHER_WORKSPACE_ID = '9d8c7b6a-5f4e-4d3c-8b2a-1f0e9d8c7b6a';
const NOW = new Date('2026-11-30T12:00:00Z');
const ACTOR = userActor('user-1');

/** An in-memory repository; like the real one, every lookup is filtered by workspace and names ignore case. */
function memoryRepository() {
	const folders = new Map<string, Omit<AssetFolderRecord, 'assetCount'>>();
	const assets = new Map<string, AssetRecord>();
	const withCount = (folder: Omit<AssetFolderRecord, 'assetCount'>): AssetFolderRecord => ({
		...folder,
		assetCount: [...assets.values()].filter(asset => asset.folderId === folder.id && asset.status === 'ready').length,
	});
	const owned = (workspaceId: string, folderId: string) => {
		const folder = folders.get(folderId);
		return folder?.workspaceId === workspaceId ? folder : null;
	};
	const repository: AssetFolderRepository = {
		assetsIn: (workspaceId, folderId) => Promise.resolve([...assets.values()].filter(asset => asset.workspaceId === workspaceId && asset.folderId === folderId)),
		find: (workspaceId, folderId) => {
			const folder = owned(workspaceId, folderId);
			return Promise.resolve(folder ? withCount(folder) : null);
		},
		insert: (workspaceId, name) => {
			const folder = { createdAt: NOW, id: crypto.randomUUID(), name, updatedAt: NOW, workspaceId };
			folders.set(folder.id, folder);
			return Promise.resolve(withCount(folder));
		},
		list: workspaceId =>
			Promise.resolve(
				[...folders.values()]
					.filter(folder => folder.workspaceId === workspaceId)
					.sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()))
					.map(withCount)
			),
		nameTaken: (workspaceId, name, exceptId) =>
			Promise.resolve([...folders.values()].some(folder => folder.workspaceId === workspaceId && folder.id !== exceptId && folder.name.toLowerCase() === name.toLowerCase())),
		remove: (workspaceId, folderId) => {
			if (!owned(workspaceId, folderId)) return Promise.resolve(false);
			for (const asset of assets.values()) if (asset.folderId === folderId) assets.delete(asset.id);
			return Promise.resolve(folders.delete(folderId));
		},
		rename: (workspaceId, folderId, name) => {
			const folder = owned(workspaceId, folderId);
			if (!folder) return Promise.resolve(null);
			const renamed = { ...folder, name };
			folders.set(folderId, renamed);
			return Promise.resolve(withCount(renamed));
		},
	};
	return { assets, folders, repository };
}

/** An in-memory bucket that can be made to fail. */
function memoryStorage() {
	const objects = new Set<string>();
	let failing = false;
	const storage: ObjectStorage = {
		delete: key => {
			if (failing) return Promise.reject(new Error('DeleteObject failed'));
			objects.delete(key);
			return Promise.resolve();
		},
		get: () => Promise.resolve(null),
		head: () => Promise.resolve(null),
		presignUpload: () => Promise.resolve({ fields: {}, url: 'https://bucket.example.com' }),
		put: () => Promise.resolve(),
		publicUrl: key => `https://cdn.example.com/${key}`,
	};
	return {
		fail: () => {
			failing = true;
		},
		objects,
		storage,
	};
}

function setup(configured: AssetsResult<true> = success(true)) {
	const memory = memoryRepository();
	const bucket = memoryStorage();
	const events: AuditEventInput[] = [];
	const service = assetFolderService({
		record: event => {
			events.push(event);
			return Promise.resolve();
		},
		repository: memory.repository,
		storage: () => (configured.ok ? success(bucket.storage) : configured),
	});

	/** Puts an image in a folder: its record and its file. */
	const addImage = (folderId: string, status: AssetRecord['status'] = 'ready', name: string | null = 'photo.png') => {
		const id = crypto.randomUUID();
		const key = `${WORKSPACE_ID}/${id}.png`;
		const previewKey = status === 'ready' ? `${WORKSPACE_ID}/${id}.preview.webp` : null;
		memory.assets.set(id, {
			contentType: 'image/png',
			createdAt: NOW,
			description: null,
			folderId,
			height: null,
			id,
			key,
			name,
			previewKey,
			sizeBytes: 10,
			status,
			width: null,
			workspaceId: WORKSPACE_ID,
		});
		bucket.objects.add(key);
		if (previewKey !== null) bucket.objects.add(previewKey);
		return id;
	};

	return { addImage, bucket, events, memory, service };
}

describe('create, list and rename', () => {
	test('create a folder with a trimmed name and list folders by name with their image count', async () => {
		const context = setup();
		const sales = await context.service.create(WORKSPACE_ID, { name: '  Sales ' }, ACTOR);
		await context.service.create(WORKSPACE_ID, { name: 'black friday' }, ACTOR);
		context.addImage(sales.data?.id ?? '');
		context.addImage(sales.data?.id ?? '', 'pending');

		const folders = await context.service.list(WORKSPACE_ID);

		expect(sales.data).toMatchObject({ assetCount: 0, name: 'Sales', workspaceId: WORKSPACE_ID });
		expect(folders.data?.map(folder => [folder.name, folder.assetCount])).toEqual([
			['black friday', 0],
			['Sales', 1],
		]);
		expect((await context.service.list(OTHER_WORKSPACE_ID)).data).toEqual([]);
	});

	test('reject empty, long and repeated names, whatever their case', async () => {
		const { service } = setup();
		await service.create(WORKSPACE_ID, { name: 'Sales' }, ACTOR);

		expect((await service.create(WORKSPACE_ID, { name: '   ' }, ACTOR)).error?.code).toBe('invalid_input');
		expect((await service.create(WORKSPACE_ID, { name: 'x'.repeat(81) }, ACTOR)).error?.code).toBe('invalid_input');
		expect((await service.create(WORKSPACE_ID, { name: 'SALES' }, ACTOR)).error?.code).toBe('conflict');
		expect((await service.create(OTHER_WORKSPACE_ID, { name: 'Sales' }, ACTOR)).ok).toBe(true);
	});

	test('rename a folder, keeping its own name free and others taken', async () => {
		const { service } = setup();
		const sales = await service.create(WORKSPACE_ID, { name: 'Sales' }, ACTOR);
		await service.create(WORKSPACE_ID, { name: 'Logos' }, ACTOR);
		const id = sales.data?.id ?? '';

		expect((await service.rename(WORKSPACE_ID, id, { name: 'sales' }, ACTOR)).data?.name).toBe('sales');
		expect((await service.rename(WORKSPACE_ID, id, { name: 'logos' }, ACTOR)).error?.code).toBe('conflict');
		expect((await service.rename(OTHER_WORKSPACE_ID, id, { name: 'Mine' }, ACTOR)).error?.code).toBe('not_found');
		expect((await service.rename(WORKSPACE_ID, 'nope', { name: 'Mine' }, ACTOR)).error?.code).toBe('not_found');
	});

	test('record creating and renaming a folder, but not renaming it to the same name', async () => {
		const context = setup();
		const sales = await context.service.create(WORKSPACE_ID, { name: 'Sales' }, ACTOR);
		const id = sales.data?.id ?? '';

		await context.service.rename(WORKSPACE_ID, id, { name: 'Sales' }, ACTOR);
		await context.service.rename(WORKSPACE_ID, id, { name: 'Black Friday' }, ACTOR);
		await context.service.create(WORKSPACE_ID, { name: 'black friday' }, ACTOR);

		expect(context.events).toEqual([
			{ action: 'asset_folder.created', actor: ACTOR, metadata: { name: 'Sales' }, resourceId: id, workspaceId: WORKSPACE_ID },
			{ action: 'asset_folder.renamed', actor: ACTOR, metadata: { name: 'Black Friday', previousName: 'Sales' }, resourceId: id, workspaceId: WORKSPACE_ID },
		]);
	});

	test('get reads a folder of the workspace only', async () => {
		const { service } = setup();
		const sales = await service.create(WORKSPACE_ID, { name: 'Sales' }, ACTOR);
		const id = sales.data?.id ?? '';

		expect((await service.get(WORKSPACE_ID, id)).data?.name).toBe('Sales');
		expect((await service.get(OTHER_WORKSPACE_ID, id)).error?.code).toBe('not_found');
		expect((await service.get(WORKSPACE_ID, 'nope')).error?.code).toBe('not_found');
	});
});

describe('remove', () => {
	test('deletes the folder with its images, their files and previews, recording each uploaded image', async () => {
		const context = setup();
		const sales = await context.service.create(WORKSPACE_ID, { name: 'Sales' }, ACTOR);
		const id = sales.data?.id ?? '';
		const photo = context.addImage(id);
		context.addImage(id, 'pending');

		expect(await context.service.remove(WORKSPACE_ID, id, ACTOR)).toEqual({ data: { deletedAssets: 1, id }, ok: true });
		expect(context.memory.folders.size).toBe(0);
		expect(context.memory.assets.size).toBe(0);
		expect(context.bucket.objects.size).toBe(0);
		expect(context.events.slice(1)).toEqual([
			{ action: 'asset.deleted', actor: ACTOR, metadata: { name: 'photo.png' }, resourceId: photo, workspaceId: WORKSPACE_ID },
			{ action: 'asset_folder.deleted', actor: ACTOR, metadata: { deletedImages: 1, name: 'Sales' }, resourceId: id, workspaceId: WORKSPACE_ID },
		]);
	});

	test('keeps everything when the bucket fails', async () => {
		const context = setup();
		const sales = await context.service.create(WORKSPACE_ID, { name: 'Sales' }, ACTOR);
		const id = sales.data?.id ?? '';
		context.addImage(id);
		context.bucket.fail();

		expect((await context.service.remove(WORKSPACE_ID, id, ACTOR)).error?.code).toBe('storage_error');
		expect(context.memory.folders.size).toBe(1);
		expect(context.memory.assets.size).toBe(1);
		expect(context.events.map(event => event.action)).toEqual(['asset_folder.created']);
	});

	test('returns not_found for folders of other workspaces and malformed ids', async () => {
		const context = setup();
		const sales = await context.service.create(WORKSPACE_ID, { name: 'Sales' }, ACTOR);

		expect((await context.service.remove(OTHER_WORKSPACE_ID, sales.data?.id ?? '', ACTOR)).error?.code).toBe('not_found');
		expect((await context.service.remove(WORKSPACE_ID, 'nope', ACTOR)).error?.code).toBe('not_found');
		expect(context.memory.folders.size).toBe(1);
	});

	test('reports a missing bucket configuration', async () => {
		const { service } = setup(failure('storage_not_configured', 'Image uploads are not configured on this instance.'));

		expect((await service.remove(WORKSPACE_ID, crypto.randomUUID(), ACTOR)).error?.code).toBe('storage_not_configured');
	});
});
