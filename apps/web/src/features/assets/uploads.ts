'use client';

/**
 * The image uploads of the dashboard, shared by every page: an upload keeps
 * running when the user navigates, as long as the dashboard stays mounted
 * (`UploadProvider` in `DashboardShell`).
 *
 * Each image is checked locally, then the backend creates the asset and a
 * presigned POST (whose policy makes the bucket reject wrong types and sizes),
 * the browser sends the file straight to the bucket, and the backend confirms
 * the asset so it appears in the gallery.
 *
 * @module
 */

import { IMAGE_TYPES, type ImageContentType, MAX_ASSET_BYTES } from '@templr/assets/schemas';
import { createUploadStore } from '@upflowi/react';
import { createXhrTransport } from '@upflowi/transport-xhr';
import { confirmAssetUploadAction, createAssetUploadAction } from '@/lib/assets/actions';

/** Uploads that run at the same time. */
const CONCURRENCY = 3;

/** How long a finished upload stays in the store; its toast closes right away. */
const REMOVE_DONE_AFTER_MS = 1000;

/** What each upload needs to know: the workspace it goes to. */
export interface AssetUploadContext {
	readonly workspaceId: string;
}

/** What the backend returned for an upload. */
export interface AssetUploadMeta {
	readonly assetId: string;
}

/** Why an image was rejected before uploading it (`ItemValidationError.reason`). */
export const ASSET_UPLOAD_REJECTIONS = { invalidType: 'invalid_type', tooLarge: 'too_large' } as const;

function isImageType(type: string): type is ImageContentType {
	return Object.hasOwn(IMAGE_TYPES, type);
}

/** The dashboard's image uploads. */
export const assetUploads = createUploadStore<AssetUploadContext, AssetUploadMeta>({
	finalize: async item => {
		if (item.meta === null) throw new Error('The upload has no asset.');
		const confirmed = await confirmAssetUploadAction(item.context.workspaceId, item.meta.assetId);
		if (!confirmed.ok) throw new Error(confirmed.error.code);
	},
	prepare: async (file, { workspaceId }) => {
		if (!isImageType(file.type)) return new Error(ASSET_UPLOAD_REJECTIONS.invalidType);
		const created = await createAssetUploadAction(workspaceId, { contentType: file.type, sizeBytes: file.size });
		if (!created.ok) return new Error(created.error.code);
		// The asset id is unique, so it also identifies the upload.
		return { fileId: created.data.assetId, meta: { assetId: created.data.assetId }, options: { fields: created.data.upload.fields, url: created.data.upload.url } };
	},
	removeCompletedAfterMs: REMOVE_DONE_AFTER_MS,
	// Created on the first upload, never on the server.
	uploader: () => ({ concurrency: CONCURRENCY, transport: createXhrTransport() }),
	validate: file => {
		if (!isImageType(file.type)) return ASSET_UPLOAD_REJECTIONS.invalidType;
		if (file.size > MAX_ASSET_BYTES) return ASSET_UPLOAD_REJECTIONS.tooLarge;
		return null;
	},
});
