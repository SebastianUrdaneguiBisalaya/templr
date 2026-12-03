'use server';

/**
 * Server Actions for the signed-in user's profile. An avatar upload has
 * three steps, and the file never goes through the server:
 *
 * 1. `createAvatarUploadAction` returns a presigned POST (`upload.url`, `upload.fields`).
 * 2. The browser posts `fields` and the file as `multipart/form-data` to `upload.url`.
 * 3. `confirmAvatarUploadAction` sets it as the user's image.
 *
 * Google accounts cannot change their avatar. The email never changes.
 *
 * @module
 */

import type { ActionResult } from '@templr/api';
import type { Avatar, AvatarUpload, CreateUploadInput } from '@templr/assets';
import type { DeletedAccount, UpdateProfileInput } from '@templr/auth';
import { profileForRequest } from './server';

/** Renames the signed-in user. */
export async function updateProfileAction(input: UpdateProfileInput): Promise<ActionResult<{ readonly name: string }>> {
	return await profileForRequest.update(input);
}

/** Starts an avatar upload. Email code accounts only. */
export async function createAvatarUploadAction(input: CreateUploadInput): Promise<ActionResult<AvatarUpload>> {
	return await profileForRequest.createAvatarUpload(input);
}

/** Confirms an avatar upload after the browser sent the file. Email code accounts only. */
export async function confirmAvatarUploadAction(key: string): Promise<ActionResult<Avatar>> {
	return await profileForRequest.confirmAvatarUpload(key);
}

/** Deletes the signed-in user's account and cancels their subscription. The browser signs out afterwards. */
export async function deleteAccountAction(): Promise<ActionResult<DeletedAccount>> {
	return await profileForRequest.deleteAccount();
}
