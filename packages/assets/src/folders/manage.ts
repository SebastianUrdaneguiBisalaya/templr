/**
 * The asset folder operations, for session users (checking their role) and
 * for callers that already authorized the workspace (API keys).
 *
 * @module
 */

import { recordAuditEvent, userActor } from '@templr/audit';
import { authorize, READ, WRITE } from '../access';
import type { AssetsResult } from '../errors';
import { configuredStorage } from '../storage/configured';
import { databaseAssetFolderRepository } from './repository';
import type { FolderInput } from './schemas';
import { type AssetFolder, assetFolderService, type DeletedAssetFolder } from './service';

/**
 * The folders service for callers that already authorized the workspace,
 * e.g. with `requireApiKey`. Filter by the authorized workspace id only.
 */
export const workspaceAssetFolders = assetFolderService({ record: recordAuditEvent, repository: databaseAssetFolderRepository, storage: configuredStorage });

/**
 * Lists the workspace's folders by name. Any member.
 *
 * @param userId - The session user's id; never from the client.
 * @param workspaceId - The workspace.
 */
export async function listAssetFolders(userId: string, workspaceId: string): Promise<AssetsResult<readonly AssetFolder[]>> {
	const workspace = await authorize(userId, workspaceId, READ);
	return workspace.ok ? await workspaceAssetFolders.list(workspace.data) : workspace;
}

/**
 * Reads a folder. Any member.
 *
 * @param userId - The session user's id; never from the client.
 * @param workspaceId - The workspace.
 * @param folderId - The folder.
 */
export async function getAssetFolder(userId: string, workspaceId: string, folderId: string): Promise<AssetsResult<AssetFolder>> {
	const workspace = await authorize(userId, workspaceId, READ);
	return workspace.ok ? await workspaceAssetFolders.get(workspace.data, folderId) : workspace;
}

/**
 * Creates a folder. Requires `template:update` (owners, admins and editors).
 *
 * @param userId - The session user's id; never from the client.
 * @param workspaceId - The workspace.
 * @param input - The folder's name.
 */
export async function createAssetFolder(userId: string, workspaceId: string, input: FolderInput): Promise<AssetsResult<AssetFolder>> {
	const workspace = await authorize(userId, workspaceId, WRITE);
	return workspace.ok ? await workspaceAssetFolders.create(workspace.data, input, userActor(userId)) : workspace;
}

/**
 * Renames a folder. Requires `template:update`.
 *
 * @param userId - The session user's id; never from the client.
 * @param workspaceId - The workspace.
 * @param folderId - The folder.
 * @param input - The new name.
 */
export async function renameAssetFolder(userId: string, workspaceId: string, folderId: string, input: FolderInput): Promise<AssetsResult<AssetFolder>> {
	const workspace = await authorize(userId, workspaceId, WRITE);
	return workspace.ok ? await workspaceAssetFolders.rename(workspace.data, folderId, input, userActor(userId)) : workspace;
}

/**
 * Deletes a folder with every image in it. Requires `template:update`.
 *
 * @param userId - The session user's id; never from the client.
 * @param workspaceId - The workspace.
 * @param folderId - The folder.
 */
export async function deleteAssetFolder(userId: string, workspaceId: string, folderId: string): Promise<AssetsResult<DeletedAssetFolder>> {
	const workspace = await authorize(userId, workspaceId, WRITE);
	return workspace.ok ? await workspaceAssetFolders.remove(workspace.data, folderId, userActor(userId)) : workspace;
}
