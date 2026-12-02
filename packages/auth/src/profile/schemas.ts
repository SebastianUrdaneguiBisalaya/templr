/**
 * Input of the profile operations and the rule that decides who may change
 * their avatar. No server imports, so the browser can use them too.
 *
 * @module
 */

import { z } from 'zod';
import { usesGoogle } from '../authentication/sign-in-methods';

/** The longest profile name. */
export const MAX_PROFILE_NAME_LENGTH = 64;

/** How an account signs in: with Google or with an emailed code. */
export type SignInMethod = 'email_code' | 'google';

/** The profile fields the user can change: only the name. The email never changes. */
export const updateProfileInputSchema = z.object({
	name: z
		.string()
		.trim()
		.min(1, { error: 'The name is required.' })
		.max(MAX_PROFILE_NAME_LENGTH, { error: `The name must not exceed ${MAX_PROFILE_NAME_LENGTH} characters.` }),
});

/** The new profile values. */
export type UpdateProfileInput = z.input<typeof updateProfileInputSchema>;

/**
 * How an account signs in, from its linked accounts.
 *
 * @param accounts - The user's linked accounts.
 */
export function signInMethodOf(accounts: readonly { readonly providerId: string }[]): SignInMethod {
	return usesGoogle(accounts) ? 'google' : 'email_code';
}

/**
 * Whether an account may change its avatar: only email code accounts. A
 * Google account shows the picture of its Google profile.
 *
 * @param method - How the account signs in.
 */
export function canChangeAvatar(method: SignInMethod): boolean {
	return method === 'email_code';
}
