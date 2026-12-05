import { describe, expect, test } from 'bun:test';
import { MAX_ASSET_BYTES } from '../assets/schemas';
import { type AssetsResult, failure, success } from '../errors';
import type { ObjectStorage, StoredObject, UploadPolicy } from '../storage/storage';
import { avatarContentType, avatarKey } from './schemas';
import { avatarService } from './service';

const USER_ID = '7c1e2d3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f';
const OTHER_USER_ID = '9d8c7b6a-5f4e-4d3c-8b2a-1f0e9d8c7b6a';
const NOW = new Date('2026-12-01T12:00:00Z');
const PNG = { contentType: 'image/png', sizeBytes: 2048 } as const;

/** An in-memory bucket that records the signed policies. */
function memoryStorage() {
	const objects = new Map<string, StoredObject>();
	const policies: UploadPolicy[] = [];
	const storage: ObjectStorage = {
		delete: key => {
			objects.delete(key);
			return Promise.resolve();
		},
		get: () => Promise.reject(new Error('not used')),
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

function setup(options: { readonly canChange?: boolean; readonly image?: string | null; readonly setImage?: AssetsResult<{ readonly previousImage: string | null }> } = {}) {
	const bucket = memoryStorage();
	const profile = { image: options.image ?? null };
	const service = avatarService({
		now: () => NOW,
		profile: {
			canChangeAvatar: () => Promise.resolve(success(options.canChange ?? true)),
			setImage: (_userId, image) => {
				if (options.setImage) return Promise.resolve(options.setImage);
				const previousImage = profile.image;
				profile.image = image;
				return Promise.resolve(success({ previousImage }));
			},
		},
		storage: () => success(bucket.storage),
	});
	return { bucket, profile, service };
}

describe('avatar keys', () => {
	test('are stored in the user folder with the type extension', () => {
		const key = avatarKey(USER_ID, 'image/png');
		expect(key).toMatch(new RegExp(`^avatars/${USER_ID}/[0-9a-f-]{36}\\.png$`));
		expect(avatarContentType(USER_ID, key)).toBe('image/png');
	});

	test('of another user, workspace images and unknown extensions are rejected', () => {
		expect(avatarContentType(OTHER_USER_ID, avatarKey(USER_ID, 'image/png'))).toBeNull();
		expect(avatarContentType(USER_ID, `${USER_ID}/${crypto.randomUUID()}.png`)).toBeNull();
		expect(avatarContentType(USER_ID, `avatars/${USER_ID}/${crypto.randomUUID()}.svg`)).toBeNull();
		expect(avatarContentType(USER_ID, `avatars/${USER_ID}/../${crypto.randomUUID()}.png`)).toBeNull();
	});
});

describe('createUpload', () => {
	test('signs an upload restricted to the key, the type and the size', async () => {
		const { bucket, service } = setup();
		const upload = await service.createUpload(USER_ID, PNG);
		if (!upload.ok) throw upload.error;
		expect(bucket.policies).toEqual([{ contentType: 'image/png', expiresInSeconds: 300, key: upload.data.key, maxBytes: 2048 }]);
		expect(upload.data.url).toBe(`https://cdn.example.com/${upload.data.key}`);
		expect(upload.data.expiresAt).toEqual(new Date(NOW.getTime() + 300_000));
	});

	test('rejects Google accounts', async () => {
		const { bucket, service } = setup({ canChange: false });
		const upload = await service.createUpload(USER_ID, PNG);
		expect(upload.error?.code).toBe('forbidden');
		expect(bucket.policies).toHaveLength(0);
	});

	test('rejects other types and images that are too large', async () => {
		const { service } = setup();
		// Reflect.apply passes a type the signature does not allow, as a client could.
		expect((await Reflect.apply(service.createUpload, undefined, [USER_ID, { contentType: 'image/svg+xml', sizeBytes: 10 }])).error?.code).toBe('invalid_input');
		expect((await service.createUpload(USER_ID, { contentType: 'image/png', sizeBytes: MAX_ASSET_BYTES + 1 })).error?.code).toBe('invalid_input');
	});
});

describe('confirmUpload', () => {
	test('sets the uploaded avatar as the user image', async () => {
		const { bucket, profile, service } = setup();
		const key = avatarKey(USER_ID, 'image/png');
		bucket.objects.set(key, { contentType: 'image/png', sizeBytes: 2048 });
		const avatar = await service.confirmUpload(USER_ID, key);
		expect(avatar).toEqual({ data: { image: `https://cdn.example.com/${key}` }, ok: true });
		expect(profile.image).toBe(`https://cdn.example.com/${key}`);
	});

	test('deletes the previous avatar of the user', async () => {
		const previous = avatarKey(USER_ID, 'image/jpeg');
		const { bucket, service } = setup({ image: `https://cdn.example.com/${previous}` });
		bucket.objects.set(previous, { contentType: 'image/jpeg', sizeBytes: 10 });
		const key = avatarKey(USER_ID, 'image/png');
		bucket.objects.set(key, { contentType: 'image/png', sizeBytes: 2048 });
		expect((await service.confirmUpload(USER_ID, key)).ok).toBe(true);
		expect(bucket.objects.has(previous)).toBe(false);
		expect(bucket.objects.has(key)).toBe(true);
	});

	test('keeps images that are not its avatars, such as other files of the bucket', async () => {
		const other = `${USER_ID}/${crypto.randomUUID()}.png`;
		const { bucket, service } = setup({ image: `https://cdn.example.com/${other}` });
		bucket.objects.set(other, { contentType: 'image/png', sizeBytes: 10 });
		const key = avatarKey(USER_ID, 'image/png');
		bucket.objects.set(key, { contentType: 'image/png', sizeBytes: 2048 });
		expect((await service.confirmUpload(USER_ID, key)).ok).toBe(true);
		expect(bucket.objects.has(other)).toBe(true);
	});

	test('rejects keys of other users', async () => {
		const { service } = setup();
		expect((await service.confirmUpload(OTHER_USER_ID, avatarKey(USER_ID, 'image/png'))).error?.code).toBe('not_found');
	});

	test('fails while the file is not in the bucket', async () => {
		const { service } = setup();
		expect((await service.confirmUpload(USER_ID, avatarKey(USER_ID, 'image/png'))).error?.code).toBe('upload_missing');
	});

	test('deletes a file that does not match the declared image', async () => {
		const { bucket, service } = setup();
		const key = avatarKey(USER_ID, 'image/png');
		bucket.objects.set(key, { contentType: 'text/html', sizeBytes: 2048 });
		expect((await service.confirmUpload(USER_ID, key)).error?.code).toBe('invalid_input');
		expect(bucket.objects.has(key)).toBe(false);
	});

	test('deletes the upload when the profile rejects it', async () => {
		const { bucket, service } = setup({ setImage: failure('forbidden', 'Google account.') });
		const key = avatarKey(USER_ID, 'image/png');
		bucket.objects.set(key, { contentType: 'image/png', sizeBytes: 2048 });
		expect((await service.confirmUpload(USER_ID, key)).error?.code).toBe('forbidden');
		expect(bucket.objects.has(key)).toBe(false);
	});
});
