/**
 * The workspace access check of session-authenticated template operations.
 *
 * @module
 */

import { requireWorkspaceAccess, type WorkspaceAccess } from '@templr/auth';
import { failure, success } from '../errors';
import type { TemplatesResult } from '../types';
import { fromAuthError, TEMPLATE_PERMISSIONS, type TemplateOperation } from './permissions';

/**
 * Checks that a user may perform a template operation in a workspace.
 *
 * @param userId - The session user's id; never from the client.
 * @param workspaceId - The workspace from the request.
 * @param operation - The operation, mapped to its permission by {@link TEMPLATE_PERMISSIONS}.
 * @returns The granted access, `not_found` for non-members or `forbidden` when the role lacks the permission.
 */
export async function authorize(userId: string, workspaceId: string, operation: TemplateOperation): Promise<TemplatesResult<WorkspaceAccess>> {
	const access = await requireWorkspaceAccess(userId, workspaceId, TEMPLATE_PERMISSIONS[operation]);
	return access.ok ? success(access.data) : failure(fromAuthError(access.error));
}
