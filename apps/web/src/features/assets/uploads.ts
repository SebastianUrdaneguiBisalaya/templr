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
 * The template editor waits for its images with `uploadAssetImage`.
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

/** What each upload is: an image of a workspace (in a folder, or at the root with `null`), or the user's avatar. */
export type UploadContext = { readonly folderId: string | null; readonly kind: 'asset'; readonly workspaceId: string } | { readonly kind: 'avatar' };

/** What the backend returned for an upload: the asset id, or the avatar's object key. */
export interface UploadMeta {
	readonly id: string;
}

/** Why an image was rejected before uploading it (`ItemValidationError.reason`). */
export const ASSET_UPLOAD_REJECTIONS = { invalidType: 'invalid_type', tooLarge: 'too_large' } as const;

function isImageType(type: string): type is ImageContentType {
	return Object.hasOwn(IMAGE_TYPES, type);
}

/** The size of an image in pixels, as the browser decodes it; nothing when it cannot be decoded. */
async function dimensionsOf(file: File): Promise<{ readonly height?: number; readonly width?: number }> {
	try {
		const bitmap = await createImageBitmap(file);
		const size = { height: bitmap.height, width: bitmap.width };
		bitmap.close();
		return size;
	} catch {
		return {};
	}
}

/**
 * The uploads the template editor waits for, by item id: the public URL of the
 * image once confirmed, `null` until then. Other uploads are not kept here.
 */
const awaitedUrls = new Map<string, string | null>();

/** The dashboard's image uploads. */
export const uploads = createUploadStore<UploadContext, UploadMeta>({
	finalize: async (item, { itemId }) => {
		if (item.meta === null) throw new Error('The upload has no id.');
		if (item.context.kind === 'avatar') {
			const confirmed = await confirmAvatarUploadAction(item.meta.id);
			if (!confirmed.ok) throw new Error(confirmed.error.code);
			return;
		}
		const confirmed = await confirmAssetUploadAction(item.context.workspaceId, item.meta.id);
		if (!confirmed.ok) throw new Error(confirmed.error.code);
		if (awaitedUrls.has(itemId)) awaitedUrls.set(itemId, confirmed.data.url);
	},
	prepare: async (file, context) => {
		if (!isImageType(file.type)) return new Error(ASSET_UPLOAD_REJECTIONS.invalidType);
		const input = { contentType: file.type, name: file.name, sizeBytes: file.size };
		if (context.kind === 'avatar') {
			const created = await createAvatarUploadAction(input);
			if (!created.ok) return new Error(created.error.code);
			// The object key is unique, so it also identifies the upload.
			return { fileId: created.data.key, meta: { id: created.data.key }, options: { fields: created.data.upload.fields, url: created.data.upload.url } };
		}
		const folder = context.folderId === null ? {} : { folderId: context.folderId };
		const created = await createAssetUploadAction(context.workspaceId, { ...input, ...folder, ...(await dimensionsOf(file)) });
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

/**
 * Uploads an image of the template editor to the root of the workspace images, with the
 * same progress toasts as the gallery, and resolves to its public URL once
 * confirmed. Rejects when the image is rejected, fails or is cancelled, so the
 * editor removes it.
 *
 * @param file - The image.
 * @param workspaceId - The workspace it belongs to.
 */
export function uploadAssetImage(file: File, workspaceId: string): Promise<{ readonly url: string }> {
	const [added] = uploads.add([file], { folderId: null, kind: 'asset', workspaceId });
	if (added === undefined) return Promise.reject(new Error('The image was not added.'));
	const id = added;
	awaitedUrls.set(id, null);
	return new Promise((resolve, reject) => {
		// Whether the store listed the item yet: once listed, leaving it means it was removed.
		let listed = false;
		function settle() {
			const item = uploads.getSnapshot().items.find(current => current.id === id);
			if (item === undefined && !listed) return;
			listed = true;
			if (item !== undefined && item.state !== 'done' && item.state !== 'failed' && item.state !== 'cancelled') return;
			const url = awaitedUrls.get(id);
			awaitedUrls.delete(id);
			unsubscribe();
			if (item?.state === 'done' && typeof url === 'string') resolve({ url });
			else reject(new Error(item?.error?.code ?? 'upload_removed'));
		}
		const unsubscribe = uploads.subscribe(settle);
		settle();
	});
}
