/**
 * Reads what an image really is from its bytes: its type and its size in
 * pixels. The server never trusts the content type or the size a client
 * declares; it reads them from the file with `image-size`, which only parses
 * the header of the image.
 *
 * @module
 */

import { imageSize } from 'image-size';
import { type ImageContentType, MAX_ASSET_DIMENSION } from '../assets/schemas';
import { type AssetsResult, failure, success } from '../errors';

/** An image as read from its bytes. */
export interface InspectedImage {
	readonly contentType: ImageContentType;
	/** The height in pixels, as it is displayed (EXIF rotations applied). */
	readonly height: number;
	/** The width in pixels, as it is displayed (EXIF rotations applied). */
	readonly width: number;
}

/** The content type of each type `image-size` detects, for the types that may be uploaded. */
const DETECTED_TYPES: Readonly<Record<string, ImageContentType>> = { gif: 'image/gif', jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

/** EXIF orientations 5 to 8 rotate the image a quarter turn, so it is displayed with its width and height swapped. */
const FIRST_ROTATED_ORIENTATION = 5;

const notAnImage = () => failure('invalid_input', 'The file is not a PNG, JPEG, GIF or WebP image.');

/**
 * Reads the type and the size in pixels of an image.
 *
 * @param bytes - The image file, or at least its first bytes.
 * @returns The image, or `invalid_input` when the bytes are not an allowed image or it is too large in pixels.
 */
export function inspectImage(bytes: Uint8Array): AssetsResult<InspectedImage> {
	let size: ReturnType<typeof imageSize>;
	try {
		size = imageSize(bytes);
	} catch {
		return notAnImage();
	}
	const contentType = size.type === undefined ? undefined : DETECTED_TYPES[size.type];
	if (contentType === undefined) return notAnImage();
	const rotated = (size.orientation ?? 1) >= FIRST_ROTATED_ORIENTATION;
	const width = rotated ? size.height : size.width;
	const height = rotated ? size.width : size.height;
	if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) return notAnImage();
	if (width > MAX_ASSET_DIMENSION || height > MAX_ASSET_DIMENSION) {
		return failure('invalid_input', `The image must be at most ${MAX_ASSET_DIMENSION} pixels wide and high.`);
	}
	return success({ contentType, height, width });
}
