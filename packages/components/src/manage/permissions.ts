/**
 * The workspace permission each component operation requires, and the
 * conversion of workspace access errors into components errors. Pure, so it
 * can be tested without a database.
 *
 * @module
 */

import type { AuthError } from '@templr/auth/errors';
import type { WorkspacePermission } from '@templr/auth/permissions';
import { ComponentsError } from '../errors';

/** A component operation. */
export type ComponentOperation = 'create' | 'delete' | 'get' | 'list' | 'update';

/**
 * The permission each operation requires. Components use the template
 * roles: `owner`, `admin` and `editor` may do everything; `viewer` may only
 * `get` and `list`.
 */
export const COMPONENT_PERMISSIONS: Readonly<Record<ComponentOperation, WorkspacePermission>> = {
	create: { template: ['create'] },
	delete: { template: ['delete'] },
	get: { template: ['read'] },
	list: { template: ['read'] },
	update: { template: ['update'] },
};

/**
 * Converts an error of the workspace access check into a {@link ComponentsError}.
 * Anything that is not a permission or database problem hides the workspace
 * as `not_found`.
 *
 * @param error - The error returned by `requireWorkspaceAccess`.
 */
export function fromAuthError(error: AuthError): ComponentsError {
	switch (error.code) {
		case 'forbidden':
			return new ComponentsError('forbidden', error.message, { cause: error });
		case 'database_error':
			return new ComponentsError('database_error', error.message, { cause: error });
		case 'not_found':
		case 'unauthorized':
		case 'validation_error':
		case 'conflict':
		case 'rate_limited':
			return new ComponentsError('not_found', 'Workspace not found.', { cause: error });
	}
}
