'use client';

import type { PublicUser } from '@templr/auth';
import type { WorkspaceRole } from '@templr/auth/permissions';
import type { ReactNode } from 'react';
import { WorkspaceAuthorization } from '@/features/permissions/workspace-authorization';
import { SessionProvider } from '@/lib/current-user';

interface WorkspaceProvidersProps {
	readonly children: ReactNode;
	/** The user's roles in the active workspace; empty without one. */
	readonly roles: readonly WorkspaceRole[];
	/** The signed-in user, read on the server. */
	readonly user: PublicUser;
	/** The active workspace, or `null` without one. */
	readonly workspaceId: string | null;
}

/** Gives the Client Components below the signed-in user (`useCurrentUser`) and their permissions in the active workspace. */
export function WorkspaceProviders({ children, roles, user, workspaceId }: WorkspaceProvidersProps) {
	return (
		<SessionProvider user={user}>
			<WorkspaceAuthorization roles={roles} userId={user.id} workspaceId={workspaceId}>
				{children}
			</WorkspaceAuthorization>
		</SessionProvider>
	);
}
