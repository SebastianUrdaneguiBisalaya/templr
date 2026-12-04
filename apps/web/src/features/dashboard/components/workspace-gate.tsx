import { toPublicUser } from '@templr/auth';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { AUTH_PATHS } from '@/features/auth/paths';
import { CHECKOUT_PATH } from '@/features/billing/paths';
import { hasAccess } from '@/lib/billing/server';
import { getSession } from '@/lib/session';
import { getActiveWorkspace } from '@/lib/workspaces/active';
import { NoWorkspace } from './no-workspace';
import { WorkspaceProviders } from './workspace-providers';

interface WorkspaceGateProps {
	/**
	 * The checkout: reachable without access to the cloud and without a
	 * workspace, so a new user can pay before creating one. Every other page
	 * sends a user without access to the checkout.
	 */
	readonly checkout?: boolean;
	/** The page body, rendered only when the user has an active workspace (or on the checkout). */
	readonly children: ReactNode;
}

/**
 * The guard of every protected page, rendered by the page inside its own
 * `<Suspense>` so the `(dashboard)` layout always renders the page. Without a
 * session, back to sign-in; in the cloud, without access (no plan of their own
 * and no workspace whose owner has one), to the checkout; without workspaces,
 * the empty state to create one. Otherwise it gives the page the signed-in
 * user and their permissions. The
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
export async function WorkspaceGate({ checkout = false, children }: WorkspaceGateProps) {
	const session = await getSession();
	if (!session.ok) redirect(AUTH_PATHS.signIn);
	if (!checkout) {
		const access = await hasAccess(session.data.user.id);
		// A failed check is an error of the page, never a free pass.
		if (!access.ok) throw access.error;
		if (!access.data) redirect(CHECKOUT_PATH);
	}
	const active = (await getActiveWorkspace())?.active;

	return (
		<WorkspaceProviders roles={active?.roles ?? []} user={toPublicUser(session.data.user)} workspaceId={active?.id ?? null}>
			{active || checkout ? children : <NoWorkspace />}
		</WorkspaceProviders>
	);
}
