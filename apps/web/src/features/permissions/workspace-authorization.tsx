'use client';

import type { WorkspaceRole } from '@templr/auth/permissions';
import { type ReactNode, useEffect, useState } from 'react';
import { AuthorizationProvider, authorizationEngine, createAuthorizationStore } from './schema';

interface WorkspaceAuthorizationProps {
	readonly children: ReactNode;
	/** The user's roles in the active workspace; empty without one. */
	readonly roles: readonly WorkspaceRole[];
	readonly userId: string;
	/** The active workspace, the tenant of every decision. */
	readonly workspaceId: string | null;
}

/** Context of one workspace: the tenant id, or none without an active workspace. */
function contextOf(workspaceId: string | null) {
	return workspaceId ? { tenantId: workspaceId } : {};
}

/**
 * Gives the platform the user's permissions in the active workspace. The store
 * is created once with the server's values, so the first render matches the
 * server; switching workspaces updates the subject and the tenant.
 */
export function WorkspaceAuthorization({ children, roles, userId, workspaceId }: WorkspaceAuthorizationProps) {
	const [store] = useState(() => createAuthorizationStore({ context: contextOf(workspaceId), engine: authorizationEngine, subject: { id: userId, roles } }));

	useEffect(() => {
		store.setSubject({ id: userId, roles });
		store.setContext(contextOf(workspaceId));
	}, [roles, store, userId, workspaceId]);

	return <AuthorizationProvider store={store}>{children}</AuthorizationProvider>;
}
