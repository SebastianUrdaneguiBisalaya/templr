/**
 * Profile operations of the web app: read and rename the signed-in user,
 * and change their avatar (the browser sends the file straight to the
 * bucket). The user comes from the session; `@templr/auth` and
 * `@templr/assets` keep Google accounts from changing their avatar.
 *
 * Dependencies are injected so tests run without Next.js, a bucket or a database.
 *
 * @module
 */

import type * as assetsPackage from '@templr/assets';
import type { CreateUploadInput } from '@templr/assets';
import type * as authPackage from '@templr/auth';
import type { UpdateProfileInput } from '@templr/auth';
import { z } from 'zod';
import { type SessionDeps, sessionRunners } from '../actions/run';

/** The package functions the operations use. */
export type ProfileApi = Pick<typeof authPackage, 'getProfile' | 'updateProfile'> & Pick<typeof assetsPackage, 'confirmAvatarUpload' | 'createAvatarUpload'>;

/** What the operations depend on. */
export interface ProfileOperationsDeps extends SessionDeps {
	/** The profile and avatar functions of the packages. */
	readonly profile: ProfileApi;
}

/** Shapes only; the packages validate the name, the image and the key. */
const noArgs = z.object({});
const keyArgs = z.object({ key: z.string() });

/**
 * Creates the profile operations.
 *
 * @param deps - The session reader, the page refresh and the packages.
 */
export function profileOperations(deps: ProfileOperationsDeps) {
	const { profile } = deps;
	const { read, write } = sessionRunners(deps);

	return {
		/** Confirms an avatar upload once the browser has sent the file; it becomes the user's image. */
		confirmAvatarUpload: (key: string) => write(keyArgs, { key }, (userId, args) => profile.confirmAvatarUpload(userId, args.key)),

		/** Starts an avatar upload: returns the presigned POST the browser sends the file to. Nothing changes on screen yet. */
		createAvatarUpload: (input: CreateUploadInput) => read(noArgs, {}, userId => profile.createAvatarUpload(userId, input)),

		/** Reads the signed-in user's profile. */
		get: () => read(noArgs, {}, userId => profile.getProfile(userId)),

		/** Renames the signed-in user. The email never changes. */
		update: (input: UpdateProfileInput) => write(noArgs, {}, userId => profile.updateProfile(userId, input)),
	};
}

/** The profile operations. */
export type ProfileOperations = ReturnType<typeof profileOperations>;
