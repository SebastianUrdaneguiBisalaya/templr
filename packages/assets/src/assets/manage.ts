/**
 * The assets operations, for session users (checking their role) and for
 * callers that already authorized the workspace (API keys).
 *
 * @module
 */

import { recordAuditEvent, userActor } from '@templr/audit';
import { type AuthError, requireWorkspaceAccess, type WorkspacePermission } from '@templr/auth';
import type { PageQuery } from '@templr/database/pagination';
import { AssetsError, type AssetsErrorCode, type AssetsResult, success } from '../errors';
import { readStorageConfig } from '../storage/env';
import { createS3Storage, type ObjectStorage } from '../storage/storage';
import { databaseAssetRepository } from './repository';
import type { CreateUploadInput } from './schemas';
import { type Asset, type AssetPage, type AssetUpload, assetService } from './service';

let storage: AssetsResult<ObjectStorage> | undefined;

/** Creates the S3 client on first use from the environment, so importing this module never fails. */
function configuredStorage(): AssetsResult<ObjectStorage> {
	if (storage === undefined) {
		const config = readStorageConfig();
		storage = config.ok ? success(createS3Storage(config.data)) : config;
	}
	return storage;
}

/**
 * The assets service for callers that already authorized the workspace,
 * e.g. with `requireApiKey`. Filter by the authorized workspace id only.
 */
export const workspaceAssets = assetService({ record: recordAuditEvent, repository: databaseAssetRepository, storage: configuredStorage });

/** Members who can edit templates can upload and delete images; every member can list them. */
const WRITE: WorkspacePermission = { template: ['update'] };
const READ: WorkspacePermission = { template: ['read'] };

/** Converts an access error; anything unexpected is a database problem. */
function fromAuthError(error: AuthError): { readonly error: AssetsError; readonly ok: false } {
	const code: AssetsErrorCode = error.code === 'forbidden' || error.code === 'not_found' ? error.code : 'database_error';
	return { error: new AssetsError(code, error.message, { cause: error }), ok: false };
}

/** Checks the session user's access to the workspace, returning its id. */
async function authorize(userId: string, workspaceId: string, permission: WorkspacePermission): Promise<AssetsResult<string>> {
	const access = await requireWorkspaceAccess(userId, workspaceId, permission);
	return access.ok ? success(access.data.workspaceId) : fromAuthError(access.error);
}

/**
 * Starts an image upload. Requires `template:update` (owners, admins and editors).
 *
 * @param userId - The session user's id; never from the client.
 * @param workspaceId - The workspace.
 * @param input - The image's content type and size.
 */
export async function createAssetUpload(userId: string, workspaceId: string, input: CreateUploadInput): Promise<AssetsResult<AssetUpload>> {
	const workspace = await authorize(userId, workspaceId, WRITE);
	return workspace.ok ? await workspaceAssets.createUpload(workspace.data, input) : workspace;
}

/**
 * Confirms an image upload. Requires `template:update`.
 *
 * @param userId - The session user's id; never from the client.
 * @param workspaceId - The workspace.
 * @param assetId - The asset from {@link createAssetUpload}.
 */
export async function confirmAssetUpload(userId: string, workspaceId: string, assetId: string): Promise<AssetsResult<Asset>> {
	const workspace = await authorize(userId, workspaceId, WRITE);
	return workspace.ok ? await workspaceAssets.confirmUpload(workspace.data, assetId, userActor(userId)) : workspace;
}

/**
 * Lists the workspace's images, newest first. Any member.
 *
 * @param userId - The session user's id; never from the client.
 * @param workspaceId - The workspace.
 * @param query - The parsed `cursor` and `limit`.
 */
export async function listAssets(userId: string, workspaceId: string, query: PageQuery): Promise<AssetsResult<AssetPage>> {
	const workspace = await authorize(userId, workspaceId, READ);
	return workspace.ok ? await workspaceAssets.list(workspace.data, query) : workspace;
}

/**
 * Deletes an image. Requires `template:update`.
 *
 * @param userId - The session user's id; never from the client.
 * @param workspaceId - The workspace.
 * @param assetId - The asset.
 */
export async function deleteAsset(userId: string, workspaceId: string, assetId: string): Promise<AssetsResult<{ readonly id: string }>> {
	const workspace = await authorize(userId, workspaceId, WRITE);
	return workspace.ok ? await workspaceAssets.remove(workspace.data, assetId, userActor(userId)) : workspace;
}
