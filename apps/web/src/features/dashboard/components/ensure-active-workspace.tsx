'use client';

import { useEffect, useRef } from 'react';
import { setActiveWorkspaceAction } from '@/lib/workspaces/actions';

interface EnsureActiveWorkspaceProps {
	/** The workspace to activate: the session has none active yet. */
	readonly workspaceId: string;
}

/**
 * Saves the first workspace as the session's active one. The sidebar and the
 * pages already render with it; this persists the choice through a Server Action, since a
 * Server Component cannot change the session cookie while rendering.
 */
export function EnsureActiveWorkspace({ workspaceId }: EnsureActiveWorkspaceProps) {
	const done = useRef(false);

	useEffect(() => {
		if (done.current) return;
		done.current = true;
		void setActiveWorkspaceAction(workspaceId);
	}, [workspaceId]);

	return null;
}
