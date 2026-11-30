import { type AuthError, requireSession } from '@templr/auth';
import { headers } from 'next/headers';
import { cache } from 'react';

/** The request's session, read once per render however many components ask for it. */
export const getSession = cache(async () => requireSession(await headers()));

/** The signed-in user's id from the session, or `unauthorized`. Never take it from the client. */
export async function currentUserId(): Promise<{ readonly data: string; readonly ok: true } | { readonly error: AuthError; readonly ok: false }> {
	const session = await getSession();
	return session.ok ? { data: session.data.user.id, ok: true } : session;
}
