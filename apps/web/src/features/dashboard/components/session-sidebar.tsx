import { toPublicUser } from '@templr/auth';
import { billingEnabled } from '@/lib/billing/server';
import { getSession } from '@/lib/session';
import { getActiveWorkspace } from '@/lib/workspaces/active';
import type { WorkspaceOption } from '../workspaces';
import { AppSidebar } from './app-sidebar';
import { EnsureActiveWorkspace } from './ensure-active-workspace';
import { WorkspaceProviders } from './workspace-providers';

/**
 * The sidebar with the signed-in user, their workspaces and their permissions
 * in the active one. The `(dashboard)` layout renders it inside `<Suspense>`,
 * next to the page, so the page never waits for it. Without a session it
 * renders nothing: the page's `WorkspaceGate` redirects to sign-in. When no
 * workspace is active, the first one is used and saved.
 */
export async function SessionSidebar() {
	const session = await getSession();
	if (!session.ok) return null;
	const state = await getActiveWorkspace();
	const active = state?.active;
	const workspaces: readonly WorkspaceOption[] = (state?.workspaces ?? []).map(({ id, name }) => ({ id, name }));

	return (
		<WorkspaceProviders roles={active?.roles ?? []} user={toPublicUser(session.data.user)} workspaceId={active?.id ?? null}>
			<AppSidebar activeWorkspaceId={active?.id ?? null} billingEnabled={billingEnabled} workspaces={workspaces} />
			{state?.persist && active && <EnsureActiveWorkspace workspaceId={active.id} />}
		</WorkspaceProviders>
	);
}
