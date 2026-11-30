/**
 * Sends the sign-in notification when a session is created.
 *
 * @module
 */

import { db } from '@templr/database';
import { user } from '@templr/database/schema';
import { logger } from '@templr/logging';
import { eq } from 'drizzle-orm';
import { attempt } from '../errors';
import { sendSignInNotificationEmail } from './emails';
import { shouldNotifySignIn } from './sign-in-notification';

/** The session fields the notification reads. */
export interface CreatedSession {
	readonly createdAt: Date;
	readonly ipAddress?: string | null;
	readonly userAgent?: string | null;
	readonly userId: string;
}

/**
 * Emails the user about a new session, except for the session of the sign-up.
 * Failures are logged and never block the sign-in.
 *
 * @param session - The session that was just created.
 */
export async function notifySignIn(session: CreatedSession): Promise<void> {
	const rows = await attempt('Could not read the signed-in user.', () =>
		db.select({ createdAt: user.createdAt, email: user.email, name: user.name }).from(user).where(eq(user.id, session.userId)).limit(1)
	);
	if (!rows.ok) {
		logger.child({ module: 'auth' }).error({ err: rows.error }, 'Failed to read the signed-in user');
		return;
	}

	const owner = rows.data[0];
	if (!owner || !shouldNotifySignIn(owner.createdAt, session.createdAt)) return;
	await sendSignInNotificationEmail(owner, { at: session.createdAt, ipAddress: session.ipAddress, userAgent: session.userAgent });
}
