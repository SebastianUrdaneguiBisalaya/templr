/**
 * The avatar operations of the session user, wired to the bucket and to the
 * profile of `@templr/auth`.
 *
 * @module
 */

import { type AuthError, getProfile, setProfileImage } from '@templr/auth';
import type { CreateUploadInput } from '../assets/schemas';
import { AssetsError, type AssetsErrorCode, type AssetsResult, success } from '../errors';
import { configuredStorage } from '../storage/configured';
import { type Avatar, type AvatarUpload, avatarService } from './service';

/** Converts a profile error; anything unexpected is a database problem. */
function fromAuthError(error: AuthError): { readonly error: AssetsError; readonly ok: false } {
	const code: AssetsErrorCode = error.code === 'forbidden' || error.code === 'not_found' ? error.code : 'database_error';
	return { error: new AssetsError(code, error.message, { cause: error }), ok: false };
}

const avatars = avatarService({
	profile: {
		canChangeAvatar: async userId => {
			const profile = await getProfile(userId);
			return profile.ok ? success(profile.data.canChangeAvatar) : fromAuthError(profile.error);
		},
		setImage: async (userId, image) => {
			const replaced = await setProfileImage(userId, image);
			return replaced.ok ? success(replaced.data) : fromAuthError(replaced.error);
		},
	},
	storage: configuredStorage,
});

/**
 * Starts an avatar upload. Email code accounts only; Google accounts get `forbidden`.
 *
 * @param userId - The session user's id; never from the client.
 * @param input - The image's content type and size.
 */
export async function createAvatarUpload(userId: string, input: CreateUploadInput): Promise<AssetsResult<AvatarUpload>> {
	return await avatars.createUpload(userId, input);
}

/**
 * Confirms an avatar upload and sets it as the user's image.
 *
 * @param userId - The session user's id; never from the client.
 * @param key - The key from {@link createAvatarUpload}.
 */
export async function confirmAvatarUpload(userId: string, key: string): Promise<AssetsResult<Avatar>> {
	return await avatars.confirmUpload(userId, key);
}
