import { toPublicUser } from '@templr/auth';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { AUTH_PATHS } from '@/features/auth/paths';
import { getSession } from '@/lib/session';
import { getActiveWorkspace } from '@/lib/workspaces/active';
import { NoWorkspace } from './no-workspace';
import { WorkspaceProviders } from './workspace-providers';

interface WorkspaceGateProps {
	/** The page body, rendered only when the user has an active workspace. */
	readonly children: ReactNode;
}

/**
 * The guard of every protected page, rendered by the page inside its own
 * `<Suspense>` so the `(dashboard)` layout always renders the page. Without a
 * session, back to sign-in; without workspaces, the empty state to create one.
 * Otherwise it gives the page the signed-in user and their permissions. The
 * session and the workspaces are read once per request (React `cache`), shared
 * with the sidebar.
 *
 * @example
 * ```tsx
 * <Suspense>
 * 	<WorkspaceGate>
 * 		<MembersContent />
 * 	</WorkspaceGate>
 * </Suspense>
 * ```
 */
export async function WorkspaceGate({ children }: WorkspaceGateProps) {
	const session = await getSession();
	if (!session.ok) redirect(AUTH_PATHS.signIn);
	const active = (await getActiveWorkspace())?.active;

	return (
		<WorkspaceProviders roles={active?.roles ?? []} user={toPublicUser(session.data.user)} workspaceId={active?.id ?? null}>
			{active ? children : <NoWorkspace />}
		</WorkspaceProviders>
	);
}
