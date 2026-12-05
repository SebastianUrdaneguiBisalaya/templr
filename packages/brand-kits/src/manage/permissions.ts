/**
 * The workspace permission each brand kit operation requires, and the
 * conversion of workspace access errors into brand kits errors. Pure, so it
 * can be tested without a database.
 *
 * @module
 */

import type { AuthError } from '@templr/auth/errors';
import type { WorkspacePermission } from '@templr/auth/permissions';
import { BrandKitsError } from '../errors';

/** A brand kit operation. */
export type BrandKitOperation = 'create' | 'delete' | 'get' | 'list' | 'setDefault' | 'update';

/**
 * The permission each operation requires. Brand kits use the template
 * roles: `owner`, `admin` and `editor` may do everything; `viewer` may only
 * `get` and `list`.
 */
export const BRAND_KIT_PERMISSIONS: Readonly<Record<BrandKitOperation, WorkspacePermission>> = {
	create: { template: ['create'] },
	delete: { template: ['delete'] },
	get: { template: ['read'] },
	list: { template: ['read'] },
	setDefault: { template: ['update'] },
	update: { template: ['update'] },
};

/**
 * Converts an error of the workspace access check into a {@link BrandKitsError}.
 * Anything that is not a permission or database problem hides the workspace
 * as `not_found`.
 *
 * @param error - The error returned by `requireWorkspaceAccess`.
 */
export function fromAuthError(error: AuthError): BrandKitsError {
	switch (error.code) {
		case 'forbidden':
			return new BrandKitsError('forbidden', error.message, { cause: error });
		case 'database_error':
			return new BrandKitsError('database_error', error.message, { cause: error });
		case 'not_found':
		case 'unauthorized':
		case 'validation_error':
		case 'conflict':
		case 'rate_limited':
			return new BrandKitsError('not_found', 'Workspace not found.', { cause: error });
	}
}
