import { describe, expect, mock, test } from 'bun:test';
import type { AssetFolderRecord, AssetFolderRepository, AssetRecord, AssetRepository, ObjectContent, ObjectStorage, RemoteImage } from '@templr/assets';
import { AuthError } from '@templr/auth/errors';
import type { WorkspacePermission } from '@templr/auth/permissions';
import sharp from 'sharp';

const WORKSPACE_ID = '7c1e2d3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f';
const OTHER_WORKSPACE_ID = '9d8c7b6a-5f4e-4d3c-8b2a-1f0e9d8c7b6a';
const FOLDER_ID = '3a4b5c6d-7e8f-4a9b-8c0d-1e2f3a4b5c6d';
const OTHER_FOLDER_ID = '5c6d7e8f-9a0b-4c1d-8e2f-3a4b5c6d7e8f';
const NOW = new Date('2026-12-05T12:00:00Z');

/** A 600 × 300 PNG, made locally. */
const PNG = new Uint8Array(
	await sharp({ create: { background: '#ff0000', channels: 3, height: 300, width: 600 } })
		.png()
		.toBuffer()
);

/** The keys the fake `requireApiKey` knows: their workspace and the template actions their scope grants. */
const KEYS: Readonly<Record<string, { readonly actions: readonly string[]; readonly workspaceId: string }>> = {
	'other-workspace-write-key': { actions: ['read', 'create', 'update', 'delete'], workspaceId: OTHER_WORKSPACE_ID },
	'read-key': { actions: ['read'], workspaceId: WORKSPACE_ID },
	'write-key': { actions: ['read', 'create', 'update', 'delete'], workspaceId: WORKSPACE_ID },
};

// The real `requireApiKey` verifies keys through Better Auth and its database; tests replace it.
function verifyKey(headers: Headers, permission: WorkspacePermission) {
	const key = headers.get('x-api-key');
	const known = key === null ? undefined : KEYS[key];
	if (known === undefined) return { error: new AuthError('unauthorized', 'Invalid or expired API key.'), ok: false };
	const granted = (permission.template ?? []).every(action => known.actions.includes(action));
	if (!granted) return { error: new AuthError('forbidden', 'This API key does not allow this action.'), ok: false };
	return { data: { keyId: key, scope: 'read', workspaceId: known.workspaceId }, ok: true };
}
mock.module('@templr/auth', () => ({
	requireApiKey: (headers: Headers, permission: WorkspacePermission) => Promise.resolve(verifyKey(headers, permission)),
	// Imported by the packages; the session routes are not under test.
	requireWorkspaceAccess: () => Promise.resolve({ error: new AuthError('not_found', 'Workspace not found.'), ok: false }),
}));
mock.module('@templr/database', () => ({ db: {} }));

/** The folders: one in the workspace of the keys, one in another workspace. */
const folders = new Map<string, AssetFolderRecord>([
	[FOLDER_ID, { assetCount: 0, createdAt: NOW, id: FOLDER_ID, name: 'Summer sale', updatedAt: NOW, workspaceId: WORKSPACE_ID }],
	[OTHER_FOLDER_ID, { assetCount: 0, createdAt: NOW, id: OTHER_FOLDER_ID, name: 'Private', updatedAt: NOW, workspaceId: OTHER_WORKSPACE_ID }],
]);
const records = new Map<string, AssetRecord>();
const objects = new Map<string, ObjectContent>();
/** The URLs the fake download was asked for. */
const downloaded: string[] = [];

const owned = (workspaceId: string, assetId: string) => {
	const record = records.get(assetId);
	return record?.workspaceId === workspaceId ? record : null;
};
const countIn = (folderId: string) => [...records.values()].filter(record => record.folderId === folderId && record.status === 'ready').length;

// The repositories read the database and the bucket is S3; tests keep both in memory, with the real services on top.
const assetRepository: AssetRepository = {
	find: (workspaceId, assetId) => Promise.resolve(owned(workspaceId, assetId)),
	hasFolder: (workspaceId, folderId) => Promise.resolve(folders.get(folderId)?.workspaceId === workspaceId),
	insert: asset => {
		const record: AssetRecord = { ...asset, createdAt: NOW, description: asset.description ?? null, height: null, id: crypto.randomUUID(), previewKey: null, status: 'pending', width: null };
		records.set(record.id, record);
		return Promise.resolve(record);
	},
	listReady: (workspaceId, query, scope, search) => {
		const matches = (record: AssetRecord) => search === undefined || [record.name, record.description].some(text => text?.toLowerCase().includes(search.toLowerCase()));
		const items = [...records.values()].filter(
			record => record.workspaceId === workspaceId && record.status === 'ready' && (scope === 'all' || record.folderId === scope.folderId) && matches(record)
		);
		return Promise.resolve({ items: items.slice(0, query.limit), nextCursor: null, total: items.length });
	},
	markReady: (workspaceId, assetId, ready) => {
		const record = owned(workspaceId, assetId);
		if (!record) return Promise.resolve(null);
		const updated: AssetRecord = { ...record, ...ready, status: 'ready' };
		records.set(assetId, updated);
		return Promise.resolve(updated);
	},
	remove: (workspaceId, assetId) => Promise.resolve(owned(workspaceId, assetId) !== null && records.delete(assetId)),
	update: (workspaceId, assetId, changes) => {
		const record = owned(workspaceId, assetId);
		if (!record) return Promise.resolve(null);
		const updated: AssetRecord = { ...record, ...changes };
		records.set(assetId, updated);
		return Promise.resolve(updated);
	},
};
const folderRepository: AssetFolderRepository = {
	assetsIn: (workspaceId, folderId) => Promise.resolve([...records.values()].filter(record => record.workspaceId === workspaceId && record.folderId === folderId)),
	find: (workspaceId, folderId) => {
		const folder = folders.get(folderId);
		return Promise.resolve(folder?.workspaceId === workspaceId ? { ...folder, assetCount: countIn(folderId) } : null);
	},
	insert: () => Promise.reject(new Error('not used')),
	list: workspaceId => Promise.resolve([...folders.values()].filter(folder => folder.workspaceId === workspaceId).map(folder => ({ ...folder, assetCount: countIn(folder.id) }))),
	nameTaken: () => Promise.resolve(false),
	remove: () => Promise.reject(new Error('not used')),
	rename: () => Promise.reject(new Error('not used')),
};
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
	presignUpload: policy => Promise.resolve({ fields: { key: policy.key }, url: 'https://bucket.example.com' }),
	publicUrl: key => `https://cdn.example.com/${key}`,
	put: object => {
		objects.set(object.key, { body: object.body, contentType: object.contentType });
		return Promise.resolve();
	},
};

const actual = await import('@templr/assets');
const record = () => Promise.resolve();
mock.module('@templr/assets', () => ({
	...actual,
	workspaceAssetFolders: actual.assetFolderService({ record, repository: folderRepository, storage: () => ({ data: storage, ok: true }) }),
	workspaceAssets: actual.assetService({
		// Only this URL serves an image; anything else is refused, as a private address would be.
		download: (url: string) => {
			downloaded.push(url);
			const image: RemoteImage = { bytes: PNG, name: 'hero.png' };
			return Promise.resolve(
				url === 'https://images.example.com/hero.png' ? { data: image, ok: true } : { error: new actual.AssetsError('invalid_input', 'The URL must point to a public address.'), ok: false }
			);
		},
		now: () => NOW,
		record,
		repository: assetRepository,
		storage: () => ({ data: storage, ok: true }),
	}),
}));

/** Whether the plan's storage is full, and the sizes checked against it. */
let storageFull = false;
const checkedSizes: number[] = [];
const actualBilling = await import('@templr/billing');
mock.module('@templr/billing', () => ({
	...actualBilling,
	configuredQuotas: {
		checkStorage: (_workspaceId: string, sizeBytes: number) => {
			checkedSizes.push(sizeBytes);
			return Promise.resolve(storageFull ? { error: new actualBilling.BillingError('quota_exceeded', 'The plan allows 10 MB of images.'), ok: false } : { data: null, ok: true });
		},
	},
}));

const { V1_ROUTES } = await import('./routes');

const headers = (key?: string): HeadersInit => (key === undefined ? {} : { 'x-api-key': key });
// Next.js builds the route context; the routes only read `params`, so tests pass just that.
const staticContext = { params: Promise.resolve({}) };
const idContext = (id: string) => ({ params: Promise.resolve({ id }) });

const listFolders = (key?: string) => V1_ROUTES['/api/v1/asset-folders'].GET(new Request('http://localhost/api/v1/asset-folders', { headers: headers(key) }), staticContext);
const listAssets = (key?: string, search = '') => V1_ROUTES['/api/v1/assets'].GET(new Request(`http://localhost/api/v1/assets${search}`, { headers: headers(key) }), staticContext);
const importAsset = (key: string | undefined, body: object) =>
	V1_ROUTES['/api/v1/assets/import'].POST(new Request('http://localhost/api/v1/assets/import', { body: JSON.stringify(body), headers: headers(key), method: 'POST' }), staticContext);
const updateAsset = (key: string | undefined, id: string, body: object) =>
	V1_ROUTES['/api/v1/assets/[id]'].PATCH(new Request(`http://localhost/api/v1/assets/${id}`, { body: JSON.stringify(body), headers: headers(key), method: 'PATCH' }), idContext(id));
const confirmAsset = (key: string, id: string) =>
	V1_ROUTES['/api/v1/assets/[id]/confirm'].POST(new Request(`http://localhost/api/v1/assets/${id}/confirm`, { headers: headers(key), method: 'POST' }), idContext(id));
const createUpload = (key: string, body: object) =>
	V1_ROUTES['/api/v1/assets'].POST(new Request('http://localhost/api/v1/assets', { body: JSON.stringify(body), headers: headers(key), method: 'POST' }), staticContext);

/** Imports the image of the fake URL and returns its id. */
async function imported(body: object = {}): Promise<string> {
	const response = await importAsset('write-key', { url: 'https://images.example.com/hero.png', ...body });
	if (response.status !== 201) throw new Error(`Import failed with ${response.status}.`);
	return (await response.json()).id;
}

describe('GET /api/v1/asset-folders', () => {
	test('lists only the folders of the key workspace, with their image count', async () => {
		const response = await listFolders('read-key');

		expect(response.status).toBe(200);
		const body = await response.json();
		expect(body.items.map((folder: { id: string }) => folder.id)).toEqual([FOLDER_ID]);
		expect(body.items[0]).toMatchObject({ createdAt: NOW.toISOString(), name: 'Summer sale' });
	});

	test('requires an api key', async () => {
		expect((await listFolders()).status).toBe(401);
	});
});

describe('POST /api/v1/assets/import', () => {
	test('stores the image with its size in pixels and preview read on the server', async () => {
		checkedSizes.length = 0;
		const response = await importAsset('write-key', { description: 'Summer hero', folderId: FOLDER_ID, url: 'https://images.example.com/hero.png' });

		expect(response.status).toBe(201);
		const body = await response.json();
		expect(body).toMatchObject({ contentType: 'image/png', description: 'Summer hero', folderId: FOLDER_ID, height: 300, name: 'hero.png', sizeBytes: PNG.byteLength, width: 600 });
		expect(body.previewUrl).toMatch(/^https:\/\/cdn\.example\.com\/.+\.preview\.webp$/);
		expect(checkedSizes).toEqual([PNG.byteLength]);
	});

	test('needs a write key', async () => {
		expect((await importAsset('read-key', { url: 'https://images.example.com/hero.png' })).status).toBe(403);
		expect((await importAsset(undefined, { url: 'https://images.example.com/hero.png' })).status).toBe(401);
	});

	test('rejects invalid bodies before downloading anything', async () => {
		downloaded.length = 0;

		for (const body of [{}, { url: 'ftp://images.example.com/hero.png' }, { url: 'https://images.example.com/hero.png', folderId: 'nope' }]) {
			expect((await importAsset('write-key', body)).status).toBe(400);
		}
		expect(downloaded).toEqual([]);
	});

	test('answers 400 for refused URLs and 404 for folders of other workspaces', async () => {
		const before = records.size;

		expect((await importAsset('write-key', { url: 'http://169.254.169.254/latest/meta-data' })).status).toBe(400);
		expect((await importAsset('write-key', { folderId: OTHER_FOLDER_ID, url: 'https://images.example.com/hero.png' })).status).toBe(404);
		expect(records.size).toBe(before);
	});

	test('answers 402 when the image does not fit the plan, storing nothing', async () => {
		const before = records.size;
		storageFull = true;
		try {
			const response = await importAsset('write-key', { url: 'https://images.example.com/hero.png' });
			expect(response.status).toBe(402);
			expect((await response.json()).error.code).toBe('quota_exceeded');
		} finally {
			storageFull = false;
		}
		expect(records.size).toBe(before);
	});
});

describe('GET /api/v1/assets', () => {
	test('filters by folder, the root and a search on the name and the description', async () => {
		const inFolder = await imported({ description: 'Beach banner', folderId: FOLDER_ID, name: 'summer.png' });
		const atRoot = await imported({ name: 'logo-red.png' });

		const ids = async (search: string) => ((await (await listAssets('read-key', search)).json()).items as { id: string }[]).map(item => item.id);

		expect(await ids(`?folder=${FOLDER_ID}&search=BEACH`)).toEqual([inFolder]);
		expect(await ids('?folder=root&search=logo')).toEqual([atRoot]);
		expect(await ids('?search=summer')).toContain(inFolder);
		expect(await ids('?search=summer')).not.toContain(atRoot);
	});

	test('answers 404 for folders of other workspaces and 400 for malformed folders and long searches', async () => {
		expect((await listAssets('read-key', `?folder=${OTHER_FOLDER_ID}`)).status).toBe(404);
		expect((await listAssets('read-key', '?folder=nope')).status).toBe(400);
		expect((await listAssets('read-key', `?search=${'x'.repeat(101)}`)).status).toBe(400);
	});

	test('never lists the images of another workspace', async () => {
		await imported();

		expect((await (await listAssets('other-workspace-write-key')).json()).items).toEqual([]);
	});
});

describe('PATCH /api/v1/assets/:id', () => {
	test('describes an image and moves it to a folder and back to the root', async () => {
		const id = await imported();

		const described = await updateAsset('write-key', id, { description: 'Red logo', folderId: FOLDER_ID });
		expect(described.status).toBe(200);
		expect(await described.json()).toMatchObject({ description: 'Red logo', folderId: FOLDER_ID, id });

		expect(await (await updateAsset('write-key', id, { description: null, folderId: null })).json()).toMatchObject({ description: null, folderId: null });
	});

	test('needs a write key and answers 404 for images and folders of other workspaces', async () => {
		const id = await imported();

		expect((await updateAsset('read-key', id, { description: 'Logo' })).status).toBe(403);
		expect((await updateAsset('other-workspace-write-key', id, { description: 'Logo' })).status).toBe(404);
		expect((await updateAsset('write-key', id, { folderId: OTHER_FOLDER_ID })).status).toBe(404);
		expect((await updateAsset('write-key', id, {})).status).toBe(400);
	});
});

describe('POST /api/v1/assets/:id/confirm', () => {
	test('records the size in pixels read from the file, not the one sent by the client', async () => {
		const created = await createUpload('write-key', { contentType: 'image/png', height: 1, sizeBytes: PNG.byteLength, width: 1 });
		const { assetId, upload } = await created.json();
		objects.set(upload.fields.key, { body: PNG, contentType: 'image/png' });

		const confirmed = await confirmAsset('write-key', assetId);

		expect(confirmed.status).toBe(200);
		expect(await confirmed.json()).toMatchObject({ height: 300, width: 600 });
	});
});
