/**
 * The workspace the protected pages work in. Server only.
 *
 * @module
 */

import type { UserWorkspace } from '@templr/auth';
import { cache } from 'react';
import { getSession } from '../session';
import { workspacesForRequest } from './server';

/** The user's workspaces and the one the pages use. */
export interface ActiveWorkspaceState {
	/** The session's active workspace, or the first one when none is active; `undefined` without workspaces. */
	readonly active: UserWorkspace | undefined;
	/** Whether {@link active} still has to be saved as the session's active workspace. */
	readonly persist: boolean;
	/** Every workspace of the user, by name. */
	readonly workspaces: readonly UserWorkspace[];
}

/**
 * The signed-in user's workspaces and the active one, read once per request.
 * `undefined` without a session.
 */
export const getActiveWorkspace = cache(async (): Promise<ActiveWorkspaceState | undefined> => {
	const session = await getSession();
	if (!session.ok) return undefined;
	const listed = await workspacesForRequest.listMine();
	const workspaces = listed.ok ? listed.data : [];
	const sessionActiveId = session.data.session.activeOrganizationId ?? null;
	const active = workspaces.find(workspace => workspace.id === sessionActiveId) ?? workspaces[0];
	return { active, persist: active !== undefined && active.id !== sessionActiveId, workspaces };
});
