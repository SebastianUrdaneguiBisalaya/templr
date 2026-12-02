/**
 * The profile operations wired to the request: the user from the Better Auth
 * session and the page refresh of `next/cache`. Server only: used by the
 * Server Actions (`actions.ts`) and by Server Components to read the profile.
 *
 * @module
 */

import { profileOperations } from '@templr/api';
import { confirmAvatarUpload, createAvatarUpload } from '@templr/assets';
import { getProfile, updateProfile } from '@templr/auth';
import { refresh } from 'next/cache';
import { currentUserId } from '../session';

/** The profile operations for the current request. */
export const profileForRequest = profileOperations({
	currentUser: currentUserId,
	profile: { confirmAvatarUpload, createAvatarUpload, getProfile, updateProfile },
	refresh,
});
