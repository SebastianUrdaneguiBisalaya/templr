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
import type { DeletedAccount, UpdateProfileInput } from '@templr/auth';
import type { BillingService } from '@templr/billing';
import { z } from 'zod';
import { type PackageResult, type SessionDeps, sessionRunners } from '../actions/run';

/** The package functions the operations use. */
export type ProfileApi = Pick<typeof authPackage, 'checkAccountDeletion' | 'deleteAccount' | 'getProfile' | 'updateProfile'> & Pick<typeof assetsPackage, 'confirmAvatarUpload' | 'createAvatarUpload'>;

/** What the operations depend on. */
export interface ProfileOperationsDeps extends SessionDeps {
	/** Cancels the user's subscription before their account is deleted; `null` without billing. */
	readonly billing: Pick<BillingService, 'cancel'> | null;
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
	const { billing, profile } = deps;

	/**
	 * Deletes the account of the signed-in user: checks that it can be
	 * deleted, cancels their subscription in Mercado Pago (their subscription
	 * and payments are kept as a record), then soft-deletes it.
	 */
	async function deleteAccount(userId: string): Promise<PackageResult<DeletedAccount>> {
		const allowed = await profile.checkAccountDeletion(userId);
		if (!allowed.ok) return allowed;
		if (billing) {
			const cancelled = await billing.cancel(userId);
			if (!cancelled.ok && cancelled.error.code !== 'not_found') return cancelled;
		}
		return await profile.deleteAccount(userId);
	}
	const { read, write } = sessionRunners(deps);

	return {
		/** Confirms an avatar upload once the browser has sent the file; it becomes the user's image. */
		confirmAvatarUpload: (key: string) => write(keyArgs, { key }, (userId, args) => profile.confirmAvatarUpload(userId, args.key)),

		/** Starts an avatar upload: returns the presigned POST the browser sends the file to. Nothing changes on screen yet. */
		createAvatarUpload: (input: CreateUploadInput) => read(noArgs, {}, userId => profile.createAvatarUpload(userId, input)),

		/** Deletes the signed-in user's account; the browser signs out afterwards. */
		deleteAccount: () => write(noArgs, {}, deleteAccount),

		/** Reads the signed-in user's profile. */
		get: () => read(noArgs, {}, userId => profile.getProfile(userId)),

		/** Renames the signed-in user. The email never changes. */
		update: (input: UpdateProfileInput) => write(noArgs, {}, userId => profile.updateProfile(userId, input)),
	};
}

/** The profile operations. */
export type ProfileOperations = ReturnType<typeof profileOperations>;
