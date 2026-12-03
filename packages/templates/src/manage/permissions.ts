/**
 * The workspace permission each template operation requires, and the
 * conversion of workspace access errors into templates errors. Pure, so it
 * can be tested without a database.
 *
 * @module
 */

import type { AuthError } from '@templr/auth/errors';
import type { WorkspacePermission } from '@templr/auth/permissions';
import { TemplatesError } from '../errors';

/** A template operation. */
export type TemplateOperation = 'create' | 'delete' | 'get' | 'list' | 'listVersions' | 'publish' | 'update';

/**
 * The permission each operation requires: `owner`, `admin` and `editor` may
 * do everything; `viewer` may only `get`, `list` and `listVersions`.
 * Publishing requires `update`: whoever can edit a draft can publish it.
 */
export const TEMPLATE_PERMISSIONS: Readonly<Record<TemplateOperation, WorkspacePermission>> = {
	create: { template: ['create'] },
	delete: { template: ['delete'] },
	get: { template: ['read'] },
	list: { template: ['read'] },
	listVersions: { template: ['read'] },
	publish: { template: ['update'] },
	update: { template: ['update'] },
};

/**
 * Converts an error of the workspace access check into a {@link TemplatesError}.
 * Anything that is not a permission or database problem hides the workspace
 * as `not_found`.
 *
 * @param error - The error returned by `requireWorkspaceAccess`.
 */
export function fromAuthError(error: AuthError): TemplatesError {
	switch (error.code) {
		case 'forbidden':
			return new TemplatesError('forbidden', error.message, { cause: error });
		case 'database_error':
			return new TemplatesError('database_error', error.message, { cause: error });
		case 'not_found':
		case 'unauthorized':
		case 'validation_error':
		case 'conflict':
		case 'rate_limited':
			return new TemplatesError('not_found', 'Workspace not found.', { cause: error });
	}
}
