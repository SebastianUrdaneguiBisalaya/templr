'use server';

/**
 * Server Actions for template images. An upload has three steps, and the
 * file never goes through the server:
 *
 * 1. `createAssetUploadAction` returns a presigned POST (`upload.url`, `upload.fields`).
 * 2. The browser posts `fields` and the file as `multipart/form-data` to `upload.url`.
 * 3. `confirmAssetUploadAction` marks the image ready and returns its public URL.
 *
 * Server Components list images with `assetsForRequest` (`server.ts`).
 *
 * @module
 */

import type { ActionResult } from '@templr/api';
import {
	type Asset,
	type AssetFolder,
	type AssetPage,
	type AssetUpload,
	type CreateUploadInput,
	type DeletedAssetFolder,
	type FolderInput,
	socialIconsPublicUrl,
	type UpdateAssetInput,
} from '@templr/assets';
import { getSession } from '../session';
import { assetsForRequest } from './server';

/** Starts an image upload. Editors and above. */
export async function createAssetUploadAction(workspaceId: string, input: CreateUploadInput): Promise<ActionResult<AssetUpload>> {
	return await assetsForRequest.createUpload(workspaceId, input);
}

/** Confirms an image upload after the browser sent the file. Editors and above. */
export async function confirmAssetUploadAction(workspaceId: string, assetId: string): Promise<ActionResult<Asset>> {
	return await assetsForRequest.confirmUpload(workspaceId, assetId);
}

/**
 * Lists a page of the workspace images, newest first; the template editor picks from them. Every role.
 *
 * @param folderId - Every image when left out, the root with `null`, or one folder.
 */
export async function listAssetsAction(workspaceId: string, cursor?: string, folderId?: string | null): Promise<ActionResult<AssetPage>> {
	return await assetsForRequest.list(workspaceId, { cursor }, folderId);
}

/** Deletes an image. Editors and above. */
export async function deleteAssetAction(workspaceId: string, assetId: string): Promise<ActionResult<{ readonly id: string }>> {
	return await assetsForRequest.delete(workspaceId, assetId);
}

/** Changes the description of an image, moves it to another folder, or both. Editors and above. */
export async function updateAssetAction(workspaceId: string, assetId: string, input: UpdateAssetInput): Promise<ActionResult<Asset>> {
	return await assetsForRequest.update(workspaceId, assetId, input);
}

/** Lists the workspace's image folders by name, e.g. to move an image. Every role. */
export async function listAssetFoldersAction(workspaceId: string): Promise<ActionResult<readonly AssetFolder[]>> {
	return await assetsForRequest.listFolders(workspaceId);
}

/** Creates an image folder. Editors and above. */
export async function createAssetFolderAction(workspaceId: string, input: FolderInput): Promise<ActionResult<AssetFolder>> {
	return await assetsForRequest.createFolder(workspaceId, input);
}

/** Renames an image folder. Editors and above. */
export async function renameAssetFolderAction(workspaceId: string, folderId: string, input: FolderInput): Promise<ActionResult<AssetFolder>> {
	return await assetsForRequest.renameFolder(workspaceId, folderId, input);
}

/** Deletes an image folder with every image in it. Editors and above. */
export async function deleteAssetFolderAction(workspaceId: string, folderId: string): Promise<ActionResult<DeletedAssetFolder>> {
	return await assetsForRequest.deleteFolder(workspaceId, folderId);
}

/** Whether emails load the social icons from the bucket (public) rather than from this instance. Signed-in users. */
export async function socialIconsInBucketAction(): Promise<boolean> {
	const session = await getSession();
	return session.ok && socialIconsPublicUrl() !== null;
}
