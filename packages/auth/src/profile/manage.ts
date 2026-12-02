/**
 * The signed-in user's own profile: read it, rename it and set its avatar.
 * Every function takes the session user's id; never take it from the client.
 *
 * @module
 */

import { db } from '@templr/database';
import { account, user } from '@templr/database/schema';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { type AuthResult, attempt, failure, success } from '../errors';
import { canChangeAvatar, type SignInMethod, signInMethodOf, type UpdateProfileInput, updateProfileInputSchema } from './schemas';

/** The user's profile, as the settings page shows it. */
export interface Profile {
	/** Whether the user may change their avatar (email code accounts only). */
	readonly canChangeAvatar: boolean;
	readonly email: string;
	readonly id: string;
	/** Profile picture URL; `null` when there is none. */
	readonly image: string | null;
	readonly name: string;
	readonly signInMethod: SignInMethod;
}

/** The image the user had before {@link setProfileImage}, so the caller can delete it. */
export interface ReplacedImage {
	readonly previousImage: string | null;
}

/** Reads how a user signs in from their linked accounts. */
async function signInMethod(userId: string): Promise<AuthResult<SignInMethod>> {
	const accounts = await attempt('Could not read the account.', () => db.select({ providerId: account.providerId }).from(account).where(eq(account.userId, userId)));
	return accounts.ok ? success(signInMethodOf(accounts.data)) : accounts;
}

/**
 * Reads the user's profile.
 *
 * @param userId - The session user's id.
 */
export async function getProfile(userId: string): Promise<AuthResult<Profile>> {
	const rows = await attempt('Could not read the profile.', () => db.select({ email: user.email, id: user.id, image: user.image, name: user.name }).from(user).where(eq(user.id, userId)).limit(1));
	if (!rows.ok) return rows;
	const found = rows.data[0];
	if (!found) return failure('not_found', 'User not found.');
	const method = await signInMethod(userId);
	if (!method.ok) return method;
	return success({ ...found, canChangeAvatar: canChangeAvatar(method.data), signInMethod: method.data });
}

/**
 * Renames the user. The email never changes.
 *
 * @param userId - The session user's id.
 * @param input - The new name.
 */
export async function updateProfile(userId: string, input: UpdateProfileInput): Promise<AuthResult<{ readonly name: string }>> {
	const parsed = updateProfileInputSchema.safeParse(input);
	if (!parsed.success) return failure('validation_error', z.prettifyError(parsed.error));
	const rows = await attempt('Could not update the profile.', () => db.update(user).set({ name: parsed.data.name }).where(eq(user.id, userId)).returning({ name: user.name }));
	if (!rows.ok) return rows;
	const updated = rows.data[0];
	return updated ? success(updated) : failure('not_found', 'User not found.');
}

/**
 * Sets the user's avatar. Google accounts get `forbidden`: they keep the
 * picture of their Google profile.
 *
 * @param userId - The session user's id.
 * @param image - The public URL of the uploaded avatar.
 * @returns The image it replaced.
 */
export async function setProfileImage(userId: string, image: string): Promise<AuthResult<ReplacedImage>> {
	const profile = await getProfile(userId);
	if (!profile.ok) return profile;
	if (!profile.data.canChangeAvatar) return failure('forbidden', 'Accounts that sign in with Google use their Google picture.');
	const rows = await attempt('Could not update the avatar.', () => db.update(user).set({ image }).where(eq(user.id, userId)).returning({ id: user.id }));
	if (!rows.ok) return rows;
	return rows.data.length > 0 ? success({ previousImage: profile.data.image }) : failure('not_found', 'User not found.');
}
