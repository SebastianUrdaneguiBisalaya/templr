import { redirect } from 'next/navigation';
import { getSession } from '@/lib/session';
import { AFTER_SIGN_IN_PATH } from '../paths';

/**
 * Sends a user who is already signed in to the platform. It validates the
 * session (not just the cookie), so an expired session stays on the page.
 * It reads the request, so pages render it inside `<Suspense>`.
 *
 * Only for sign-in, sign-up and verify: other auth pages, such as accepting an
 * invitation, are meant for signed-in users too.
 */
export async function RedirectIfSignedIn() {
	const session = await getSession();
	if (session.ok) redirect(AFTER_SIGN_IN_PATH);
	return null;
}
