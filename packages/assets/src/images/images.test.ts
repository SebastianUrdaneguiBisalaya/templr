import { describe, expect, test } from 'bun:test';
import sharp from 'sharp';
import { inspectImage } from './inspect';
import { createPreview, previewKey } from './preview';

const solid = (width: number, height: number) => sharp({ create: { background: '#336699', channels: 3, height, width } });

describe('inspectImage', () => {
	test('reads the type and the size in pixels of every allowed format', async () => {
		const formats = [
			['image/png', await solid(120, 40).png().toBuffer()],
			['image/jpeg', await solid(120, 40).jpeg().toBuffer()],
			['image/gif', await solid(120, 40).gif().toBuffer()],
			['image/webp', await solid(120, 40).webp().toBuffer()],
		] as const;

		for (const [contentType, bytes] of formats) {
			expect(inspectImage(new Uint8Array(bytes))).toEqual({ data: { contentType, height: 40, width: 120 }, ok: true });
		}
	});

	test('swaps the width and the height of a JPEG rotated a quarter turn by its EXIF orientation', async () => {
		const rotated = new Uint8Array(await solid(120, 40).jpeg().withMetadata({ orientation: 6 }).toBuffer());

		expect(inspectImage(rotated).data).toEqual({ contentType: 'image/jpeg', height: 120, width: 40 });
	});

	test('rejects other formats, text and empty files', async () => {
		const others = [await solid(10, 10).tiff().toBuffer(), new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>'), new Uint8Array()];

		for (const bytes of others) expect(inspectImage(new Uint8Array(bytes)).error?.code).toBe('invalid_input');
	});
});

describe('createPreview', () => {
	test('scales the image down to fit 256 pixels, as WebP', async () => {
		const preview = await createPreview(new Uint8Array(await solid(1000, 500).png().toBuffer()));

		expect(await sharp(preview.data).metadata()).toMatchObject({ format: 'webp', height: 128, width: 256 });
	});

	test('never scales a small image up', async () => {
		const preview = await createPreview(new Uint8Array(await solid(64, 32).png().toBuffer()));

		expect(await sharp(preview.data).metadata()).toMatchObject({ height: 32, width: 64 });
	});

	test('fails with invalid_input when the bytes cannot be decoded', async () => {
		expect((await createPreview(new TextEncoder().encode('not an image'))).error?.code).toBe('invalid_input');
	});

	test('the preview key sits next to the image', () => {
		expect(previewKey('ws/0b6f1c2e.png')).toBe('ws/0b6f1c2e.preview.webp');
	});
});
