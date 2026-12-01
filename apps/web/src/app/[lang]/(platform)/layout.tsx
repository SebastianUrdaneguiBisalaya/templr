import { toPublicUser } from '@templr/auth';
import { redirect } from 'next/navigation';
import { type ReactNode, Suspense } from 'react';
import { AUTH_PATHS } from '@/features/auth/paths';
import { SessionProvider } from '@/lib/current-user';
import { getSession } from '@/lib/session';

/** Reads and validates the session; without one, back to sign-in. */
async function SessionGate({ children }: { readonly children: ReactNode }) {
	const session = await getSession();
	if (!session.ok) redirect(AUTH_PATHS.signIn);
	return <SessionProvider user={toPublicUser(session.data.user)}>{children}</SessionProvider>;
}

/**
 * Every page of the platform. The proxy only checks that a session cookie
 * exists; this layout validates the session on the server and shares the
 * signed-in user with the Client Components below (`useCurrentUser`). It reads
 * the request, so it renders inside `<Suspense>`.
 */
export default function PlatformLayout({ children }: LayoutProps<'/[lang]'>) {
	return (
		<Suspense>
			<SessionGate>{children}</SessionGate>
		</Suspense>
	);
}
