/**
 * Reads the bucket configuration from environment variables. Storage is
 * optional: without it, uploads answer `storage_not_configured`.
 *
 * | Variable | Required | Description |
 * | --- | --- | --- |
 * | `S3_BUCKET` | yes | Bucket name |
 * | `S3_REGION` | yes | Region, e.g. `us-east-1` (`auto` for Cloudflare R2) |
 * | `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | yes | Credentials that may put, read and delete objects |
 * | `S3_PUBLIC_URL` | yes | Public base URL of the objects, e.g. `https://cdn.example.com` or `https://<bucket>.s3.<region>.amazonaws.com` |
 * | `S3_ENDPOINT` | no | Endpoint of a non-AWS provider, e.g. `https://<account>.r2.cloudflarestorage.com` |
 * | `S3_FORCE_PATH_STYLE` | no | `true` for providers that need path-style URLs |
 *
 * Empty values count as unset.
 *
 * @module
 */

import { z } from 'zod';
import { type AssetsResult, failure, success } from '../errors';

/** The bucket configuration. */
export interface StorageConfig {
	readonly accessKeyId: string;
	readonly bucket: string;
	/** Endpoint of a non-AWS provider; `undefined` for AWS. */
	readonly endpoint?: string;
	readonly forcePathStyle: boolean;
	/** Public base URL of the objects, without a trailing slash. */
	readonly publicUrl: string;
	readonly region: string;
	readonly secretAccessKey: string;
}

/** An optional variable; empty strings become `undefined`. */
const optional = z
	.string()
	.optional()
	.transform(value => value?.trim() || undefined);

const required = (name: string) => optional.pipe(z.string({ error: `${name} is required.` }));

const envSchema = z.object({
	S3_ACCESS_KEY_ID: required('S3_ACCESS_KEY_ID'),
	S3_BUCKET: required('S3_BUCKET'),
	S3_ENDPOINT: optional.pipe(z.url({ error: 'S3_ENDPOINT must be a URL.' }).optional()),
	S3_FORCE_PATH_STYLE: optional.pipe(z.enum(['true', 'false'], { error: 'S3_FORCE_PATH_STYLE must be "true" or "false".' }).optional()),
	S3_PUBLIC_URL: required('S3_PUBLIC_URL').pipe(z.url({ error: 'S3_PUBLIC_URL must be a URL.', protocol: /^https?$/ })),
	S3_REGION: required('S3_REGION'),
	S3_SECRET_ACCESS_KEY: required('S3_SECRET_ACCESS_KEY'),
});

/** The variables storage is read from. */
export type StorageEnvironment = Readonly<Record<string, string | undefined>>;

/**
 * Whether any storage variable is set, i.e. the operator meant to configure
 * storage. `S3_FORCE_PATH_STYLE=false` does not count: it is the default, and
 * `.env.example` sets it.
 */
function anySet(source: StorageEnvironment): boolean {
	return Object.keys(envSchema.shape).some(name => {
		const value = source[name]?.trim() ?? '';
		return value !== '' && !(name === 'S3_FORCE_PATH_STYLE' && value === 'false');
	});
}

/**
 * Parses the bucket configuration. Fails with `storage_not_configured` when
 * no variable is set (or only `S3_FORCE_PATH_STYLE=false`), and with `invalid_input` listing every problem when
 * some are set but the configuration is incomplete or invalid.
 *
 * @param source - The environment, `process.env` by default.
 */
export function readStorageConfig(source: StorageEnvironment = process.env): AssetsResult<StorageConfig> {
	if (!anySet(source)) return failure('storage_not_configured', 'Image uploads are not configured on this instance.');
	const parsed = envSchema.safeParse(source);
	if (!parsed.success) return failure('invalid_input', `Invalid storage environment:\n${z.prettifyError(parsed.error)}`);
	const env = parsed.data;
	return success({
		accessKeyId: env.S3_ACCESS_KEY_ID,
		bucket: env.S3_BUCKET,
		endpoint: env.S3_ENDPOINT,
		forcePathStyle: env.S3_FORCE_PATH_STYLE === 'true',
		publicUrl: env.S3_PUBLIC_URL.replace(/\/+$/, ''),
		region: env.S3_REGION,
		secretAccessKey: env.S3_SECRET_ACCESS_KEY,
	});
}
