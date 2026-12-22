import { describe, expect, test } from 'bun:test';
import { readStorageConfig } from './env';
import { createS3Storage } from './storage';

const env = {
	S3_ACCESS_KEY_ID: 'AKIAEXAMPLE',
	S3_BUCKET: 'templr-assets',
	S3_PUBLIC_URL: 'https://cdn.example.com/',
	S3_REGION: 'us-east-1',
	S3_SECRET_ACCESS_KEY: 'secret-example',
};

describe('readStorageConfig', () => {
	test('reports storage as not configured when no variable is set', () => {
		expect(readStorageConfig({}).error?.code).toBe('storage_not_configured');
		expect(readStorageConfig({ S3_BUCKET: '  ' }).error?.code).toBe('storage_not_configured');
	});

	test('reports storage as not configured with the values of .env.example', () => {
		const example = { S3_ACCESS_KEY_ID: '', S3_BUCKET: '', S3_ENDPOINT: '', S3_FORCE_PATH_STYLE: 'false', S3_PUBLIC_URL: '', S3_REGION: '', S3_SECRET_ACCESS_KEY: '' };
		expect(readStorageConfig(example).error?.code).toBe('storage_not_configured');
	});

	test('lists every missing variable of a partial configuration', () => {
		const result = readStorageConfig({ S3_BUCKET: 'templr-assets' });
		expect(result.error?.code).toBe('invalid_input');
		expect(result.error?.message).toContain('S3_REGION');
		expect(result.error?.message).toContain('S3_PUBLIC_URL');
	});

	test('reads a complete configuration without the trailing slash of the public URL', () => {
		expect(readStorageConfig({ ...env, S3_ENDPOINT: 'https://account.r2.cloudflarestorage.com', S3_FORCE_PATH_STYLE: 'true' }).data).toEqual({
			accessKeyId: 'AKIAEXAMPLE',
			bucket: 'templr-assets',
			endpoint: 'https://account.r2.cloudflarestorage.com',
			forcePathStyle: true,
			publicUrl: 'https://cdn.example.com',
			region: 'us-east-1',
			secretAccessKey: 'secret-example',
		});
	});
});

describe('createS3Storage', () => {
	const config = readStorageConfig(env);
	if (!config.ok) throw config.error;
	const storage = createS3Storage(config.data);

	test('signs a POST policy with the key, the content type and the size range, without network', async () => {
		const upload = await storage.presignUpload({ contentType: 'image/png', expiresInSeconds: 300, key: 'w1/a.png', maxBytes: 2048 });

		expect(upload.url).toContain('templr-assets');
		expect(upload.fields).toMatchObject({ 'Content-Type': 'image/png', key: 'w1/a.png' });
		const policy = JSON.parse(Buffer.from(upload.fields.Policy ?? '', 'base64').toString('utf8'));
		expect(JSON.stringify(policy.conditions)).toContain('["content-length-range",1,2048]');
		expect(JSON.stringify(policy.conditions)).toContain('["eq","$Content-Type","image/png"]');
	});

	test('builds public URLs from the public base URL', () => {
		expect(storage.publicUrl('w1/a b.png')).toBe('https://cdn.example.com/w1/a%20b.png');
	});
});
