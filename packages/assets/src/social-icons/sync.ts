/**
 * The PNG icons of the social block in the instance's bucket. Emails load
 * images from the inbox, so the icons must be at a public URL: when a bucket
 * is configured, they are uploaded to it once per version of the icon set,
 * under `social/`, and emails load them from `S3_PUBLIC_URL` like the
 * workspace images. Without a bucket, emails load them from the instance.
 *
 * @module
 */

import { createHash } from 'node:crypto';
import { type AssetsResult, attempt, failure, success } from '../errors';
import { configuredStorage } from '../storage/configured';
import { readStorageConfig, type StorageEnvironment } from '../storage/env';
import type { ObjectStorage } from '../storage/storage';

/** The folder of the bucket the icons are stored in. */
export const SOCIAL_ICONS_FOLDER = 'social';

/** A key of an icon: `social/<style>/<network>.png`. */
const ICON_KEY = new RegExp(`^${SOCIAL_ICONS_FOLDER}/[a-z]+/[a-z0-9-]+\\.png$`);

/** How long inboxes and CDNs may cache an icon: one day, since a new icon set replaces them under the same keys. */
const ICON_CACHE_CONTROL = 'public, max-age=86400';

/** An icon to store: its key (`social/<style>/<network>.png`) and its PNG bytes. */
export interface SocialIconFile {
	readonly body: Uint8Array;
	readonly key: string;
}

/** The outcome of {@link syncSocialIcons}: how many icons were uploaded (0 when this icon set was already in the bucket). */
export interface SocialIconsSync {
	readonly uploaded: number;
}

/** A hash of every key and its bytes, so any change in the icon set is a new version. */
function versionOf(files: readonly SocialIconFile[]): string {
	const hash = createHash('sha256');
	for (const file of [...files].sort((a, b) => a.key.localeCompare(b.key))) {
		hash.update(file.key);
		hash.update(file.body);
	}
	return hash.digest('hex').slice(0, 16);
}

/**
 * Uploads the icons to the bucket unless this exact icon set is already
 * there: a marker object per version, written after every icon, records it.
 *
 * @example
 * ```ts
 * const synced = await syncSocialIcons(storage, files);
 * if (synced.ok) log.info({ uploaded: synced.data.uploaded }, 'social icons in the bucket');
 * ```
 *
 * @param storage - The bucket.
 * @param files - Every icon of the set.
 * @returns How many icons were uploaded, `invalid_input` for a key outside `social/<style>/<network>.png`, or `storage_error`.
 */
export async function syncSocialIcons(storage: ObjectStorage, files: readonly SocialIconFile[]): Promise<AssetsResult<SocialIconsSync>> {
	const invalid = files.find(file => !ICON_KEY.test(file.key));
	if (invalid) return failure('invalid_input', `Invalid social icon key: ${invalid.key}.`);
	if (files.length === 0) return success({ uploaded: 0 });

	const marker = `${SOCIAL_ICONS_FOLDER}/.versions/${versionOf(files)}`;
	return await attempt('storage_error', 'Could not upload the social icons to the bucket.', async () => {
		if ((await storage.head(marker)) !== null) return { uploaded: 0 };
		await Promise.all(files.map(file => storage.put({ body: file.body, cacheControl: ICON_CACHE_CONTROL, contentType: 'image/png', key: file.key })));
		await storage.put({ body: new Uint8Array(), contentType: 'text/plain', key: marker });
		return { uploaded: files.length };
	});
}

/**
 * Uploads the icons to the instance's bucket ({@link syncSocialIcons}); does
 * nothing when no bucket is configured.
 *
 * @param files - Every icon of the set.
 */
export async function syncConfiguredSocialIcons(files: readonly SocialIconFile[]): Promise<AssetsResult<SocialIconsSync>> {
	const storage = configuredStorage();
	if (!storage.ok) return storage.error.code === 'storage_not_configured' ? success({ uploaded: 0 }) : storage;
	return await syncSocialIcons(storage.data, files);
}

/**
 * The public URL emails load the social icons from: the bucket's
 * `S3_PUBLIC_URL` when a bucket is configured, otherwise `null` (the
 * instance serves them).
 *
 * @param source - The environment, `process.env` by default.
 */
export function socialIconsPublicUrl(source: StorageEnvironment = process.env): string | null {
	const config = readStorageConfig(source);
	return config.ok ? config.data.publicUrl : null;
}
