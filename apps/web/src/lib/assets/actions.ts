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

import type { Asset, AssetUpload, CreateUploadInput } from '@templr/assets';
import type { ActionResult } from '../actions/result';
import { assetsForRequest } from './server';

/** Starts an image upload. Editors and above. */
export async function createAssetUploadAction(workspaceId: string, input: CreateUploadInput): Promise<ActionResult<AssetUpload>> {
	return await assetsForRequest.createUpload(workspaceId, input);
}

/** Confirms an image upload after the browser sent the file. Editors and above. */
export async function confirmAssetUploadAction(workspaceId: string, assetId: string): Promise<ActionResult<Asset>> {
	return await assetsForRequest.confirmUpload(workspaceId, assetId);
}

/** Deletes an image. Editors and above. */
export async function deleteAssetAction(workspaceId: string, assetId: string): Promise<ActionResult<{ readonly id: string }>> {
	return await assetsForRequest.delete(workspaceId, assetId);
}
