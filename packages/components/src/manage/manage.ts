/**
 * The components operations for session users, wired to the workspace
 * access check of `@templr/auth`, to PostgreSQL and to the audit log.
 *
 * @module
 */

import { recordAuditEvent } from '@templr/audit';
import { requireWorkspaceAccess } from '@templr/auth';
import { failure, success } from '../errors';
import { fromAuthError } from './permissions';
import { databaseComponentRepository } from './repository';
import { componentService } from './service';

const service = componentService({
	authorize: async (userId, workspaceId, permission) => {
		const access = await requireWorkspaceAccess(userId, workspaceId, permission);
		return access.ok ? success(access.data.workspaceId) : failure(fromAuthError(access.error));
	},
	record: recordAuditEvent,
	repository: databaseComponentRepository,
});

/** Creates a component; see {@link componentService}. Requires `template:create`. */
export const createComponent = service.create;

/** Reads a component with its document. Requires `template:read`. */
export const getComponent = service.get;

/** Lists the components of a workspace, most recently updated first. Requires `template:read`. */
export const listComponents = service.list;

/** Updates the name, the document or both. Requires `template:update`. */
export const updateComponent = service.update;

/** Deletes a component. Requires `template:delete`. */
export const deleteComponent = service.delete;
