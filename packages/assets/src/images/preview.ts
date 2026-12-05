/**
 * The small preview of an image: a WebP of at most {@link PREVIEW_SIZE}
 * pixels on its longest side, stored next to the image. Lists show it, and
 * AI clients (through the MCP) look at it instead of the full image.
 *
 * @module
 */

import sharp from 'sharp';
import { type AssetsResult, failure, success } from '../errors';

/** The longest side of a preview, in pixels. */
export const PREVIEW_SIZE = 256;

/** The content type of every preview. */
export const PREVIEW_CONTENT_TYPE = 'image/webp';

/**
 * The object key of an image's preview, next to the image: `<workspaceId>/<uuid>.png`
 * gives `<workspaceId>/<uuid>.preview.webp`.
 *
 * @param key - The object key of the image.
 */
export function previewKey(key: string): string {
	return `${key.replace(/\.[^./]+$/, '')}.preview.webp`;
}

/**
 * Creates the preview of an image: its first frame, turned as its EXIF
 * orientation says, scaled down to fit {@link PREVIEW_SIZE} (never up).
 *
 * @param bytes - The image file.
 * @returns The WebP preview, or `invalid_input` when the image cannot be decoded.
 */
export async function createPreview(bytes: Uint8Array): Promise<AssetsResult<Uint8Array>> {
	try {
		const preview = await sharp(bytes, { animated: false })
			.rotate()
			.resize({ fit: 'inside', height: PREVIEW_SIZE, width: PREVIEW_SIZE, withoutEnlargement: true })
			.webp({ quality: 80 })
			.toBuffer();
		return success(new Uint8Array(preview));
	} catch (thrown) {
		return failure('invalid_input', 'The image could not be decoded.', thrown instanceof Error ? thrown : undefined);
	}
}
