/**
 * The workspace access check of the session operations (images and folders).
 *
 * @module
 */

import { type AuthError, requireWorkspaceAccess, type WorkspacePermission } from '@templr/auth';
import { AssetsError, type AssetsErrorCode, type AssetsResult, success } from './errors';

/** Members who can edit templates can upload, organize and delete images. */
export const WRITE: WorkspacePermission = { template: ['update'] };

/** Every member can list images and folders. */
export const READ: WorkspacePermission = { template: ['read'] };

/** Converts an access error; anything unexpected is a database problem. */
function fromAuthError(error: AuthError): { readonly error: AssetsError; readonly ok: false } {
	const code: AssetsErrorCode = error.code === 'forbidden' || error.code === 'not_found' ? error.code : 'database_error';
	return { error: new AssetsError(code, error.message, { cause: error }), ok: false };
}

/**
 * Checks the session user's access to the workspace, returning its id.
 *
 * @param userId - The session user's id; never from the client.
 * @param workspaceId - The workspace.
 * @param permission - What the user needs.
 */
export async function authorize(userId: string, workspaceId: string, permission: WorkspacePermission): Promise<AssetsResult<string>> {
	const access = await requireWorkspaceAccess(userId, workspaceId, permission);
	return access.ok ? success(access.data.workspaceId) : fromAuthError(access.error);
}
