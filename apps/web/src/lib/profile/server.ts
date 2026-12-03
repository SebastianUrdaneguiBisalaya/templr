/**
 * The profile operations wired to the request: the user from the Better Auth
 * session, the billing of the instance (to cancel the subscription of a deleted account) and the page refresh of `next/cache`. Server only: used by the
 * Server Actions (`actions.ts`) and by Server Components to read the profile.
 *
 * @module
 */

import { profileOperations } from '@templr/api';
import { confirmAvatarUpload, createAvatarUpload } from '@templr/assets';
import { checkAccountDeletion, deleteAccount, getProfile, updateProfile } from '@templr/auth';
import { refresh } from 'next/cache';
import { billing } from '../billing/server';
import { currentUserId } from '../session';

/** The profile operations for the current request. */
export const profileForRequest = profileOperations({
	billing: billing?.service ?? null,
	currentUser: currentUserId,
	profile: { checkAccountDeletion, confirmAvatarUpload, createAvatarUpload, deleteAccount, getProfile, updateProfile },
	refresh,
});
