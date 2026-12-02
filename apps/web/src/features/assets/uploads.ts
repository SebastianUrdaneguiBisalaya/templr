'use client';

/**
 * The image uploads of the dashboard, shared by every page: an upload keeps
 * running when the user navigates, as long as the dashboard stays mounted
 * (`UploadProvider` in `DashboardShell`). They are workspace images (assets)
 * and the user's avatar, so both show the same progress toasts.
 *
 * Each image is checked locally, then the backend signs a presigned POST
 * (whose policy makes the bucket reject wrong types and sizes), the browser
 * sends the file straight to the bucket, and the backend confirms it: the
 * asset appears in the gallery, or the avatar becomes the user's image.
 *
 * @module
 */

import { IMAGE_TYPES, type ImageContentType, MAX_ASSET_BYTES } from '@templr/assets/schemas';
import { createUploadStore } from '@upflowi/react';
import { createXhrTransport } from '@upflowi/transport-xhr';
import { confirmAssetUploadAction, createAssetUploadAction } from '@/lib/assets/actions';
import { confirmAvatarUploadAction, createAvatarUploadAction } from '@/lib/profile/actions';

/** Uploads that run at the same time. */
const CONCURRENCY = 3;

/** How long a finished upload stays in the store; its toast closes right away. */
const REMOVE_DONE_AFTER_MS = 1000;

/** What each upload is: an image of a workspace, or the user's avatar. */
export type UploadContext = { readonly kind: 'asset'; readonly workspaceId: string } | { readonly kind: 'avatar' };

/** What the backend returned for an upload: the asset id, or the avatar's object key. */
export interface UploadMeta {
	readonly id: string;
}

/** Why an image was rejected before uploading it (`ItemValidationError.reason`). */
export const ASSET_UPLOAD_REJECTIONS = { invalidType: 'invalid_type', tooLarge: 'too_large' } as const;

function isImageType(type: string): type is ImageContentType {
	return Object.hasOwn(IMAGE_TYPES, type);
}

/** The dashboard's image uploads. */
export const uploads = createUploadStore<UploadContext, UploadMeta>({
	finalize: async item => {
		if (item.meta === null) throw new Error('The upload has no id.');
		const confirmed = item.context.kind === 'asset' ? await confirmAssetUploadAction(item.context.workspaceId, item.meta.id) : await confirmAvatarUploadAction(item.meta.id);
		if (!confirmed.ok) throw new Error(confirmed.error.code);
	},
	prepare: async (file, context) => {
		if (!isImageType(file.type)) return new Error(ASSET_UPLOAD_REJECTIONS.invalidType);
		const input = { contentType: file.type, sizeBytes: file.size };
		if (context.kind === 'avatar') {
			const created = await createAvatarUploadAction(input);
			if (!created.ok) return new Error(created.error.code);
			// The object key is unique, so it also identifies the upload.
			return { fileId: created.data.key, meta: { id: created.data.key }, options: { fields: created.data.upload.fields, url: created.data.upload.url } };
		}
		const created = await createAssetUploadAction(context.workspaceId, input);
		if (!created.ok) return new Error(created.error.code);
		// The asset id is unique, so it also identifies the upload.
		return { fileId: created.data.assetId, meta: { id: created.data.assetId }, options: { fields: created.data.upload.fields, url: created.data.upload.url } };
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
