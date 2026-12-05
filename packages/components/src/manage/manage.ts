/**
 * The components operations for session users, wired to the workspace
 * access check of `@templr/auth`, to PostgreSQL and to the audit log.
 *
 * @module
 */

import { recordAuditEvent } from '@templr/audit';
import { requireWorkspaceAccess } from '@templr/auth';
import { renderTemplate } from '@templr/templates';
import { ComponentsError, failure, success } from '../errors';
import { fromAuthError } from './permissions';
import { databaseComponentRepository } from './repository';
import { componentService } from './service';

const service = componentService({
	authorize: async (userId, workspaceId, permission) => {
		const access = await requireWorkspaceAccess(userId, workspaceId, permission);
		return access.ok ? success(access.data.workspaceId) : failure(fromAuthError(access.error));
	},
	record: recordAuditEvent,
	render: async document => {
		const rendered = await renderTemplate({ document });
		if (rendered.ok) return success({ html: rendered.data.html });
		const code = rendered.error.code === 'invalid_document' ? 'invalid_document' : 'render_failed';
		return failure(new ComponentsError(code, rendered.error.message, { cause: rendered.error, issues: rendered.error.issues }));
	},
	repository: databaseComponentRepository,
});

/** Creates a component; see {@link componentService}. Requires `template:create`. */
export const createComponent = service.create;

/** Reads a component with its document. Requires `template:read`. */
export const getComponent = service.get;

/** Lists the components of a workspace, most recently updated first. Requires `template:read`. */
export const listComponents = service.list;

/** Lists the components of an already authorized workspace, like {@link listComponents}; no access check. */
export const readComponents = service.read;

/** Updates the name, the document or both. Requires `template:update`. */
export const updateComponent = service.update;

/** Renders a component to email HTML with its current content. Requires `template:read`. */
export const previewComponent = service.preview;

/** Deletes a component. Requires `template:delete`. */
export const deleteComponent = service.delete;
