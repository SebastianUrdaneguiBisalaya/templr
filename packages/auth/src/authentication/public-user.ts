/**
 * The fields of the signed-in user that may reach the browser.
 *
 * @module
 */

/** The signed-in user as the web app shows it: no tokens, flags or timestamps. */
export interface PublicUser {
	readonly email: string;
	readonly id: string;
	/** Profile picture URL, e.g. from Google; `null` when there is none. */
	readonly image: string | null;
	readonly name: string;
}

/** The user fields of a Better Auth session that {@link toPublicUser} reads. */
export interface SessionUserFields {
	readonly email: string;
	readonly id: string;
	readonly image?: string | null | undefined;
	readonly name: string;
}

/**
 * Keeps only the public fields of a session user, so nothing else is sent to the browser.
 *
 * @param user - The user of a Better Auth session.
 *
 * @example
 * ```ts
 * const session = await requireSession(headers);
 * if (session.ok) return <SessionProvider user={toPublicUser(session.data.user)} />;
 * ```
 */
export function toPublicUser(user: SessionUserFields): PublicUser {
	return { email: user.email, id: user.id, image: user.image ?? null, name: user.name };
}
