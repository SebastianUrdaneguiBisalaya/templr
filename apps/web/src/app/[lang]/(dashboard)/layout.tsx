import { toPublicUser } from '@templr/auth';
import { redirect } from 'next/navigation';
import { type ReactNode, Suspense } from 'react';
import { AUTH_PATHS } from '@/features/auth/paths';
import { DashboardShell } from '@/features/dashboard/components/dashboard-shell';
import type { WorkspaceOption } from '@/features/dashboard/workspaces';
import { SessionProvider } from '@/lib/current-user';
import { getSession } from '@/lib/session';
import { getActiveWorkspace } from '@/lib/workspaces/active';

/**
 * Reads and validates the session and the user's workspaces; without a session,
 * back to sign-in. When no workspace is active, the first one is used and saved.
 */
async function SessionGate({ children }: { readonly children: ReactNode }) {
	const session = await getSession();
	if (!session.ok) redirect(AUTH_PATHS.signIn);
	const state = await getActiveWorkspace();
	const active = state?.active;
	const workspaces: readonly WorkspaceOption[] = (state?.workspaces ?? []).map(({ id, name }) => ({ id, name }));
	return (
		<SessionProvider user={toPublicUser(session.data.user)}>
			<DashboardShell activeWorkspaceId={active?.id ?? null} persistActive={state?.persist ?? false} roles={active?.roles ?? []} workspaces={workspaces}>
				{children}
			</DashboardShell>
		</SessionProvider>
	);
}

/**
 * Every protected page. The proxy only checks that a session cookie exists;
 * this layout validates the session on the server, shares the signed-in user
 * with the Client Components below (`useCurrentUser`) and renders the sidebar
 * and the page header. It reads the request, so it renders inside `<Suspense>`.
 */
export default function DashboardLayout({ children }: LayoutProps<'/[lang]'>) {
	return (
		<Suspense>
			<SessionGate>{children}</SessionGate>
		</Suspense>
	);
}
