/**
 * Rules and content of the email that tells a user their account was signed in.
 * Pure functions: no database or mailer access.
 *
 * @module
 */

/** Sessions created this soon after the account belong to the sign-up, which gets the welcome email instead. */
export const NEW_ACCOUNT_WINDOW_MS = 60_000;

/** What the notification reports about a sign-in. */
export interface SignInDetails {
	/** When the session was created. */
	readonly at: Date;
	/** The IP address of the request, when known. */
	readonly ipAddress?: string | null;
	/** The user agent of the request, when known. */
	readonly userAgent?: string | null;
}

/**
 * Whether a new session deserves a sign-in notification: every session except
 * the one created by the sign-up itself.
 *
 * @param userCreatedAt - When the account was created.
 * @param sessionCreatedAt - When the session was created.
 */
export function shouldNotifySignIn(userCreatedAt: Date, sessionCreatedAt: Date): boolean {
	return sessionCreatedAt.getTime() - userCreatedAt.getTime() > NEW_ACCOUNT_WINDOW_MS;
}

/**
 * The plain-text body of the sign-in notification.
 *
 * @param name - The user's name.
 * @param details - When and from where the user signed in.
 */
export function signInNotificationText(name: string, details: SignInDetails): string {
	const lines = [`Hi ${name},`, '', 'Your Templr account was just signed in.', '', `Time: ${details.at.toUTCString()}`];
	if (details.ipAddress) lines.push(`IP address: ${details.ipAddress}`);
	if (details.userAgent) lines.push(`Device: ${details.userAgent}`);
	lines.push('', 'If this was not you, sign out of every session and contact your workspace administrator.');
	return lines.join('\n');
}
