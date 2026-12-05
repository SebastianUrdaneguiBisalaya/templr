/**
 * The brand kits operations for session users, wired to the workspace access
 * check of `@templr/auth`, to PostgreSQL and to the audit log.
 *
 * @module
 */

import { recordAuditEvent } from '@templr/audit';
import { requireWorkspaceAccess } from '@templr/auth';
import { failure, success } from '../errors';
import { fromAuthError } from './permissions';
import { databaseBrandKitRepository } from './repository';
import { brandKitService } from './service';

const service = brandKitService({
	authorize: async (userId, workspaceId, permission) => {
		const access = await requireWorkspaceAccess(userId, workspaceId, permission);
		return access.ok ? success(access.data.workspaceId) : failure(fromAuthError(access.error));
	},
	record: recordAuditEvent,
	repository: databaseBrandKitRepository,
});

/** Creates a brand kit; the first one of a workspace becomes its default. Requires `template:create`. */
export const createBrandKit = service.create;

/** Reads a brand kit with its settings. Requires `template:read`. */
export const getBrandKit = service.get;

/** Lists every brand kit of a workspace, the default first. Requires `template:read`. */
export const listBrandKits = service.list;

/** Reads every brand kit of an already authorized workspace with its settings, the default first; no access check. */
export const readBrandKits = service.read;

/** Makes a brand kit the workspace's default. Requires `template:update`. */
export const setDefaultBrandKit = service.setDefault;

/** Renames a brand kit, replaces its settings, or both. Requires `template:update`. */
export const updateBrandKit = service.update;

/** Deletes a brand kit; a deleted default passes to another brand kit. Requires `template:delete`. */
export const deleteBrandKit = service.delete;
