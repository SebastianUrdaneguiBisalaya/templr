import { describe, expect, test } from 'bun:test';
import type { ObjectStorage, PutObject } from '../storage/storage';
import { type SocialIconFile, socialIconsPublicUrl, syncSocialIcons } from './sync';

/** An in-memory bucket that records every write. */
function memoryStorage(options: { readonly failPut?: boolean } = {}) {
	const objects = new Map<string, PutObject>();
	const storage: ObjectStorage = {
		delete: key => {
			objects.delete(key);
			return Promise.resolve();
		},
		get: () => Promise.reject(new Error('not used')),
		head: key => {
			const object = objects.get(key);
			return Promise.resolve(object ? { contentType: object.contentType, sizeBytes: object.body.byteLength } : null);
		},
		presignUpload: () => Promise.reject(new Error('not used')),
		publicUrl: key => `https://cdn.example.com/${key}`,
		put: object => {
			if (options.failPut) return Promise.reject(new Error('AccessDenied'));
			objects.set(object.key, object);
			return Promise.resolve();
		},
	};
	return { objects, storage };
}

const icon = (key: string, byte = 1): SocialIconFile => ({ body: new Uint8Array([byte]), key });
const ICONS = [icon('social/color/github.png'), icon('social/black/github.png', 2)];

describe('syncSocialIcons', () => {
	test('uploads every icon as a cacheable PNG, then a marker of the icon set', async () => {
		const bucket = memoryStorage();

		expect(await syncSocialIcons(bucket.storage, ICONS)).toEqual({ data: { uploaded: 2 }, ok: true });
		expect(bucket.objects.get('social/color/github.png')).toMatchObject({ cacheControl: 'public, max-age=86400', contentType: 'image/png' });
		expect([...bucket.objects.keys()].filter(key => key.startsWith('social/.versions/'))).toHaveLength(1);
	});

	test('uploads nothing when the same icon set is already in the bucket', async () => {
		const bucket = memoryStorage();
		await syncSocialIcons(bucket.storage, ICONS);

		expect(await syncSocialIcons(bucket.storage, [...ICONS].reverse())).toEqual({ data: { uploaded: 0 }, ok: true });
	});

	test('uploads again when any icon changes', async () => {
		const bucket = memoryStorage();
		await syncSocialIcons(bucket.storage, ICONS);

		expect(await syncSocialIcons(bucket.storage, [icon('social/color/github.png', 9), ICONS[1] ?? icon('social/black/github.png')])).toEqual({ data: { uploaded: 2 }, ok: true });
	});

	test('rejects keys outside social/<style>/<network>.png without uploading', async () => {
		const bucket = memoryStorage();

		expect((await syncSocialIcons(bucket.storage, [icon('workspace/../avatars/x.png')])).error?.code).toBe('invalid_input');
		expect(bucket.objects.size).toBe(0);
	});

	test('returns storage_error when the bucket fails, without writing the marker', async () => {
		const bucket = memoryStorage({ failPut: true });

		expect((await syncSocialIcons(bucket.storage, ICONS)).error?.code).toBe('storage_error');
		expect(bucket.objects.size).toBe(0);
	});
});

describe('socialIconsPublicUrl', () => {
	test('is the bucket public URL when a bucket is configured, otherwise null', () => {
		const env = { S3_ACCESS_KEY_ID: 'key', S3_BUCKET: 'templr', S3_PUBLIC_URL: 'https://cdn.example.com/', S3_REGION: 'auto', S3_SECRET_ACCESS_KEY: 'secret' };

		expect(socialIconsPublicUrl(env)).toBe('https://cdn.example.com');
		expect(socialIconsPublicUrl({})).toBeNull();
	});
});
