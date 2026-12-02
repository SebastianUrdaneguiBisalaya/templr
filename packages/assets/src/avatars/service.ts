/**
 * The avatar logic, in two steps like workspace images, and the file never
 * goes through the server:
 *
 * 1. {@link AvatarService.createUpload} signs a POST restricted to a new key
 *    in the user's folder, its content type and its size.
 * 2. {@link AvatarService.confirmUpload} checks the object is in the bucket
 *    with the declared type and within the limit, sets it as the user's
 *    image and deletes the avatar it replaces.
 *
 * Only accounts that sign in with an email code may change their avatar.
 *
 * @module
 */

import { z } from 'zod';
import { type CreateUploadInput, createUploadInputSchema, MAX_ASSET_BYTES, UPLOAD_EXPIRES_IN_SECONDS } from '../assets/schemas';
import { type AssetsResult, attempt, failure, success } from '../errors';
import type { ObjectStorage, PresignedUpload } from '../storage/storage';
import { avatarContentType, avatarFolder, avatarKey } from './schemas';

/** A pending avatar upload: send `fields` and then the file as `multipart/form-data` to `upload.url`. */
export interface AvatarUpload {
	/** When the upload URL stops working. */
	readonly expiresAt: Date;
	/** The object key, to confirm the upload. */
	readonly key: string;
	readonly upload: PresignedUpload;
	/** Where the avatar will be served once confirmed. */
	readonly url: string;
}

/** The user's new avatar. */
export interface Avatar {
	/** The public URL, now the user's image. */
	readonly image: string;
}

/** The profile operations the avatar logic needs, as assets results. */
export interface AvatarProfile {
	/** Whether the user may change their avatar. */
	readonly canChangeAvatar: (userId: string) => Promise<AssetsResult<boolean>>;
	/** Sets the user's image, returning the one it replaced. */
	readonly setImage: (userId: string, image: string) => Promise<AssetsResult<{ readonly previousImage: string | null }>>;
}

/** What the service depends on. */
export interface AvatarServiceDeps {
	/** The current time; injected for tests. */
	readonly now?: () => Date;
	/** The user's profile. */
	readonly profile: AvatarProfile;
	/** The bucket, or why it is not available. */
	readonly storage: () => AssetsResult<ObjectStorage>;
}

const notFound = () => failure('not_found', 'Avatar upload not found.');
const googleAccount = () => failure('forbidden', 'Accounts that sign in with Google use their Google picture.');

/**
 * Creates the avatar service.
 *
 * @param deps - The bucket, the profile and the clock.
 */
export function avatarService(deps: AvatarServiceDeps) {
	const now = deps.now ?? (() => new Date());

	/** The key of a previous avatar of the user in this bucket, or `null` for any other image (e.g. Google's). */
	function previousAvatarKey(storage: ObjectStorage, userId: string, image: string | null): string | null {
		const folderUrl = storage.publicUrl(avatarFolder(userId));
		if (!image?.startsWith(folderUrl)) return null;
		const key = `${avatarFolder(userId)}${image.slice(folderUrl.length)}`;
		return avatarContentType(userId, key) ? key : null;
	}

	return {
		/**
		 * Signs the upload of a new avatar.
		 *
		 * @param userId - The session user's id.
		 * @param input - The image's content type and size.
		 */
		async createUpload(userId: string, input: CreateUploadInput): Promise<AssetsResult<AvatarUpload>> {
			const parsed = createUploadInputSchema.safeParse(input);
			if (!parsed.success) return failure('invalid_input', z.prettifyError(parsed.error));
			const allowed = await deps.profile.canChangeAvatar(userId);
			if (!allowed.ok) return allowed;
			if (!allowed.data) return googleAccount();
			const storage = deps.storage();
			if (!storage.ok) return storage;

			const key = avatarKey(userId, parsed.data.contentType);
			const upload = await attempt('storage_error', 'Could not prepare the upload.', () =>
				storage.data.presignUpload({ contentType: parsed.data.contentType, expiresInSeconds: UPLOAD_EXPIRES_IN_SECONDS, key, maxBytes: parsed.data.sizeBytes })
			);
			if (!upload.ok) return upload;

			return success({ expiresAt: new Date(now().getTime() + UPLOAD_EXPIRES_IN_SECONDS * 1000), key, upload: upload.data, url: storage.data.publicUrl(key) });
		},

		/**
		 * Confirms an avatar upload: sets it as the user's image and deletes
		 * the avatar it replaces. Confirming twice is harmless.
		 *
		 * @param userId - The session user's id.
		 * @param key - The key from {@link createUpload}; only the user's own keys are accepted.
		 */
		async confirmUpload(userId: string, key: string): Promise<AssetsResult<Avatar>> {
			const contentType = avatarContentType(userId, key);
			if (!contentType) return notFound();
			const storage = deps.storage();
			if (!storage.ok) return storage;

			const object = await attempt('storage_error', 'Could not check the upload.', () => storage.data.head(key));
			if (!object.ok) return object;
			if (!object.data) return failure('upload_missing', 'The avatar has not been uploaded yet.');
			const discard = () => attempt('storage_error', 'Could not delete the avatar.', () => storage.data.delete(key));
			if (object.data.contentType !== contentType || object.data.sizeBytes > MAX_ASSET_BYTES) {
				// Should not happen with the signed policy; remove anything that slipped through.
				await discard();
				return failure('invalid_input', 'The uploaded file does not match the declared image.');
			}

			const image = storage.data.publicUrl(key);
			const replaced = await deps.profile.setImage(userId, image);
			if (!replaced.ok) {
				await discard();
				return replaced;
			}

			const previous = previousAvatarKey(storage.data, userId, replaced.data.previousImage);
			// The new avatar is already set; an old file left behind is harmless.
			if (previous && previous !== key) await attempt('storage_error', 'Could not delete the previous avatar.', () => storage.data.delete(previous));
			return success({ image });
		},
	};
}

/** The avatar service. */
export type AvatarService = ReturnType<typeof avatarService>;
