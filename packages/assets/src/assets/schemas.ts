/**
 * What may be uploaded: images that email clients display, up to a size limit.
 *
 * @module
 */

import { z } from 'zod';

/**
 * Image types email clients display, with their file extension. SVG is left
 * out: most email clients do not render it and it can carry scripts.
 */
export const IMAGE_TYPES = {
	'image/gif': 'gif',
	'image/jpeg': 'jpg',
	'image/png': 'png',
	'image/webp': 'webp',
} as const;

/** An allowed image content type. */
export type ImageContentType = keyof typeof IMAGE_TYPES;

/** The largest image: 5 MiB. Email images should be much smaller. */
export const MAX_ASSET_BYTES = 5 * 1024 * 1024;

/** How long an upload URL stays valid. */
export const UPLOAD_EXPIRES_IN_SECONDS = 5 * 60;

const contentTypes = Object.keys(IMAGE_TYPES) as [ImageContentType, ...ImageContentType[]]; // Object.keys loses the literal keys; IMAGE_TYPES has at least one.

/** The longest file name kept. */
export const MAX_ASSET_NAME_LENGTH = 255;

/** The longest description of an image. */
export const MAX_ASSET_DESCRIPTION_LENGTH = 500;

/** The largest width or height recorded, in pixels. */
export const MAX_ASSET_DIMENSION = 20_000;

const dimension = z
	.number()
	.int({ error: 'The width and height must be whole numbers of pixels.' })
	.min(1, { error: 'The width and height must be at least 1 pixel.' })
	.max(MAX_ASSET_DIMENSION, { error: `The width and height must be at most ${MAX_ASSET_DIMENSION} pixels.` });

const folderId = z.uuid({ error: 'The folder is invalid.' });

/** What an image shows; an empty text clears it. */
const description = z
	.string()
	.trim()
	.max(MAX_ASSET_DESCRIPTION_LENGTH, { error: `The description must be at most ${MAX_ASSET_DESCRIPTION_LENGTH} characters.` })
	.transform(text => (text === '' ? null : text));

export const createUploadInputSchema = z.object({
	contentType: z.enum(contentTypes, { error: `The image must be one of: ${contentTypes.join(', ')}.` }),
	/** The file's name, e.g. `logo.png`, shown in the audit log. Optional. */
	name: z
		.string()
		.trim()
		.min(1, { error: 'The file name is empty.' })
		.max(MAX_ASSET_NAME_LENGTH, { error: `The file name must be at most ${MAX_ASSET_NAME_LENGTH} characters.` })
		.optional(),
	sizeBytes: z
		.number()
		.int({ error: 'The size must be a whole number of bytes.' })
		.min(1, { error: 'The file is empty.' })
		.max(MAX_ASSET_BYTES, { error: `The image must be at most ${MAX_ASSET_BYTES / 1024 / 1024} MiB.` }),
	/** The folder to upload into; the root of the gallery when left out. */
	folderId: folderId.optional(),
	/** The image's size in pixels, read by the client. Optional. */
	width: dimension.optional(),
	height: dimension.optional(),
});

/** The image about to be uploaded: its content type, size in bytes and, optionally, file name, folder and size in pixels. */
export type CreateUploadInput = z.input<typeof createUploadInputSchema>;

/**
 * The object key of a new asset: prefixed by its workspace, unguessable and
 * with the type's extension, e.g. `<workspaceId>/<uuid>.png`.
 *
 * @param workspaceId - The owning workspace.
 * @param contentType - The image type.
 * @param id - The random part; a new UUID by default.
 */
export function assetKey(workspaceId: string, contentType: ImageContentType, id: string = crypto.randomUUID()): string {
	return `${workspaceId}/${id}.${IMAGE_TYPES[contentType]}`;
}

export const updateAssetInputSchema = z
	.object({
		/** What the image shows, used as its alt text; `null` or an empty text clears it. */
		description: description.nullable().optional(),
		/** The folder to move the image to; `null` moves it to the root. */
		folderId: folderId.nullable().optional(),
	})
	.refine(input => input.description !== undefined || input.folderId !== undefined, { error: 'Nothing to update.' });

/** The changes to an image: its description, its folder, or both. */
export type UpdateAssetInput = z.input<typeof updateAssetInputSchema>;
