/**
 * The bucket, behind a small interface so the assets logic can be tested
 * without network. The S3 implementation works with any S3-compatible
 * provider (AWS S3, Cloudflare R2, MinIO, Backblaze B2...).
 *
 * @module
 */

import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, NoSuchKey, NotFound, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { createPresignedPost } from '@aws-sdk/s3-presigned-post';
import type { StorageConfig } from './env';

/** A presigned upload: the client sends `fields` and the file as `multipart/form-data` to `url`. */
export interface PresignedUpload {
	readonly fields: Readonly<Record<string, string>>;
	readonly url: string;
}

/** What the bucket reports about a stored object. */
export interface StoredObject {
	readonly contentType: string | null;
	readonly sizeBytes: number;
}

/** A stored object read whole. */
export interface ObjectContent {
	readonly body: Uint8Array;
	readonly contentType: string | null;
}

/** An object written from the server. */
export interface PutObject {
	readonly body: Uint8Array;
	/** The `Cache-Control` header the bucket serves it with, if any. */
	readonly cacheControl?: string;
	readonly contentType: string;
	readonly key: string;
}

/** The upload restrictions signed into a presigned upload. */
export interface UploadPolicy {
	readonly contentType: string;
	readonly expiresInSeconds: number;
	readonly key: string;
	readonly maxBytes: number;
}

/** The bucket operations the assets logic needs. */
export interface ObjectStorage {
	/** Deletes an object; deleting a missing object succeeds. */
	delete(key: string): Promise<void>;
	/** Reads a whole object, or `null` when it does not exist. */
	get(key: string): Promise<ObjectContent | null>;
	/** Reads an object's metadata, or `null` when it does not exist. */
	head(key: string): Promise<StoredObject | null>;
	/** Signs a browser upload restricted to one key, one content type and a maximum size. */
	presignUpload(policy: UploadPolicy): Promise<PresignedUpload>;
	/** The public URL of an object. */
	publicUrl(key: string): string;
	/** Writes an object from the server, replacing any object with the same key. */
	put(object: PutObject): Promise<void>;
}

/**
 * Creates the storage of an S3-compatible bucket. Uploads use presigned
 * POST, the only presigned form that can enforce a maximum size.
 *
 * @param config - The bucket configuration.
 */
export function createS3Storage(config: StorageConfig): ObjectStorage {
	const client = new S3Client({
		credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey },
		endpoint: config.endpoint,
		forcePathStyle: config.forcePathStyle,
		region: config.region,
	});

	return {
		async delete(key) {
			await client.send(new DeleteObjectCommand({ Bucket: config.bucket, Key: key }));
		},

		async get(key) {
			try {
				const object = await client.send(new GetObjectCommand({ Bucket: config.bucket, Key: key }));
				if (!object.Body) return null;
				return { body: await object.Body.transformToByteArray(), contentType: object.ContentType ?? null };
			} catch (thrown) {
				if (thrown instanceof NoSuchKey || (thrown instanceof Error && thrown.name === 'NoSuchKey')) return null;
				throw thrown;
			}
		},

		async head(key) {
			try {
				const object = await client.send(new HeadObjectCommand({ Bucket: config.bucket, Key: key }));
				return { contentType: object.ContentType ?? null, sizeBytes: object.ContentLength ?? 0 };
			} catch (thrown) {
				if (thrown instanceof NotFound || (thrown instanceof Error && thrown.name === 'NotFound')) return null;
				throw thrown;
			}
		},

		async presignUpload(policy) {
			const { fields, url } = await createPresignedPost(client, {
				Bucket: config.bucket,
				Conditions: [
					['content-length-range', 1, policy.maxBytes],
					['eq', '$Content-Type', policy.contentType],
				],
				Expires: policy.expiresInSeconds,
				Fields: { 'Content-Type': policy.contentType },
				Key: policy.key,
			});
			return { fields, url };
		},

		async put(object) {
			await client.send(new PutObjectCommand({ Body: object.body, Bucket: config.bucket, CacheControl: object.cacheControl, ContentType: object.contentType, Key: object.key }));
		},

		publicUrl(key) {
			return `${config.publicUrl}/${key.split('/').map(encodeURIComponent).join('/')}`;
		},
	};
}
