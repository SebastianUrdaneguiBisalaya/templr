/**
 * The subscription guard of the workspace operations: in the cloud, a user
 * without access (no plan of their own and no workspace whose owner has one)
 * can only reach billing, so templates, components, assets, API keys and the
 * audit log answer `forbidden`. Billing, the profile and the workspace
 * operations (create a workspace, accept an invitation) stay open, so the
 * user can pay or join a covered workspace.
 *
 * @module
 */

import { AuthError } from '@templr/auth/errors';
import type { BillingResult } from '@templr/billing/errors';

/** The signed-in user's id, or why there is none. */
export type CurrentUserResult = { readonly data: string; readonly ok: true } | { readonly error: AuthError; readonly ok: false };

/** Whether a user may use the cloud: `accessFor` of `@templr/billing`, always `true` without billing. */
export type HasAccess = (userId: string) => Promise<BillingResult<boolean>>;

/**
 * Wraps the session reader of a set of operations so it fails for a user
 * without access: `forbidden` when they have none, `database_error` when it
 * cannot be checked.
 *
 * @param currentUser - Reads the signed-in user's id from the session.
 * @param hasAccess - Whether the user may use the cloud.
 */
export function requireAccess(currentUser: () => Promise<CurrentUserResult>, hasAccess: HasAccess): () => Promise<CurrentUserResult> {
	return async () => {
		const user = await currentUser();
		if (!user.ok) return user;
		const access = await hasAccess(user.data);
		if (!access.ok) return { error: new AuthError('database_error', 'Could not check the subscription.', access.error), ok: false };
		return access.data ? user : { error: new AuthError('forbidden', 'An active subscription is required.'), ok: false };
	};
}
