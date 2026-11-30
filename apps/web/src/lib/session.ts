import { type AuthError, requireSession, type WorkspaceCaller } from '@templr/auth';
import { headers } from 'next/headers';
import { cache } from 'react';

/** The request's session, read once per render however many components ask for it. */
export const getSession = cache(async () => requireSession(await headers()));

/** The signed-in user's id from the session, or `unauthorized`. Never take it from the client. */
export async function currentUserId(): Promise<{ readonly data: string; readonly ok: true } | { readonly error: AuthError; readonly ok: false }> {
	const session = await getSession();
	return session.ok ? { data: session.data.user.id, ok: true } : session;
}

/** The signed-in user with the request headers that carry their session, for the Better Auth endpoints. */
export async function currentCaller(): Promise<{ readonly data: WorkspaceCaller; readonly ok: true } | { readonly error: AuthError; readonly ok: false }> {
	const requestHeaders = await headers();
	const session = await getSession();
	return session.ok ? { data: { headers: requestHeaders, userId: session.data.user.id }, ok: true } : session;
}
