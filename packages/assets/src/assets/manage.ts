/**
 * The assets operations, for session users (checking their role) and for
 * callers that already authorized the workspace (API keys).
 *
 * @module
 */

import { recordAuditEvent, userActor } from '@templr/audit';
import type { PageQuery } from '@templr/database/pagination';
import { authorize, READ, WRITE } from '../access';
import type { AssetsResult } from '../errors';
import { downloadImage } from '../remote/download';
import { configuredStorage } from '../storage/configured';
import { type AssetScope, databaseAssetRepository } from './repository';
import type { CreateUploadInput, UpdateAssetInput } from './schemas';
import { type Asset, type AssetPage, type AssetUpload, assetService } from './service';

/**
 * The assets service for callers that already authorized the workspace,
 * e.g. with `requireApiKey`. Filter by the authorized workspace id only.
 */
export const workspaceAssets = assetService({ download: downloadImage, record: recordAuditEvent, repository: databaseAssetRepository, storage: configuredStorage });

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
 * Lists the workspace's images, newest first: every image or those of one folder. Any member.
 *
 * @param userId - The session user's id; never from the client.
 * @param workspaceId - The workspace.
 * @param query - The parsed `cursor` and `limit`.
 * @param scope - Every image (`'all'`, the default) or one folder (`null` for the root).
 * @param search - A text the name or the description must contain, whatever its case; every image without one.
 */
export async function listAssets(userId: string, workspaceId: string, query: PageQuery, scope: AssetScope = 'all', search?: string): Promise<AssetsResult<AssetPage>> {
	const workspace = await authorize(userId, workspaceId, READ);
	return workspace.ok ? await workspaceAssets.list(workspace.data, query, scope, search) : workspace;
}

/**
 * Changes the description of an image, moves it to another folder, or both. Requires `template:update`.
 *
 * @param userId - The session user's id; never from the client.
 * @param workspaceId - The workspace.
 * @param assetId - The asset.
 * @param input - The new description and folder; a missing field is kept.
 */
export async function updateAsset(userId: string, workspaceId: string, assetId: string, input: UpdateAssetInput): Promise<AssetsResult<Asset>> {
	const workspace = await authorize(userId, workspaceId, WRITE);
	return workspace.ok ? await workspaceAssets.update(workspace.data, assetId, input) : workspace;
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
