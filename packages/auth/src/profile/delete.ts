/**
 * Deleting the signed-in user's account. It is a soft delete: the user and
 * their memberships are kept as deleted rows (see `@templr/database`), so
 * nothing returns them again and their email can sign up as a new account.
 * Their sessions and sign-in accounts (Google or email code) are removed.
 *
 * A user who is the only owner of a workspace with other members cannot be
 * deleted until they make someone else an owner.
 *
 * @module
 */

import { db } from '@templr/database';
import { account, member, session, user } from '@templr/database/schema';
import { eq, inArray } from 'drizzle-orm';
import { type AuthResult, attempt, failure, success } from '../errors';
import { workspacesBlockingDeletion } from './deletion';

/** The id of a deleted account. */
export interface DeletedAccount {
	readonly id: string;
}

/**
 * Checks that the user can delete their account: `conflict` when they are
 * the only owner of a workspace with other members.
 *
 * @param userId - The session user's id; never from the client.
 */
export async function checkAccountDeletion(userId: string): Promise<AuthResult<null>> {
	const memberships = await attempt('Could not read the workspaces.', async () => {
		const own = db.select({ organizationId: member.organizationId }).from(member).where(eq(member.userId, userId));
		return await db.select({ organizationId: member.organizationId, role: member.role, userId: member.userId }).from(member).where(inArray(member.organizationId, own));
	});
	if (!memberships.ok) return memberships;
	if (workspacesBlockingDeletion(userId, memberships.data).length > 0) {
		return failure('conflict', 'You are the only owner of a workspace with other members. Make someone else an owner before deleting your account.');
	}
	return success(null);
}

/**
 * Deletes the user's account (a soft delete, with their memberships) and
 * signs them out everywhere. Cancel their subscription first: this function
 * does not know about billing.
 *
 * @param userId - The session user's id; never from the client.
 * @returns The deleted id, `conflict` (see {@link checkAccountDeletion}) or `not_found`.
 */
export async function deleteAccount(userId: string): Promise<AuthResult<DeletedAccount>> {
	const allowed = await checkAccountDeletion(userId);
	if (!allowed.ok) return allowed;

	const deleted = await attempt('Could not delete the account.', () =>
		db.transaction(async tx => {
			await tx.delete(member).where(eq(member.userId, userId));
			await tx.delete(session).where(eq(session.userId, userId));
			await tx.delete(account).where(eq(account.userId, userId));
			return await tx.delete(user).where(eq(user.id, userId)).returning({ id: user.id });
		})
	);
	if (!deleted.ok) return deleted;
	const row = deleted.data[0];
	return row ? success(row) : failure('not_found', 'User not found.');
}
