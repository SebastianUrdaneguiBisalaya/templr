import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';

/** Alt text of the share image. */
export const alt = 'Templr';

/** The size recommended by Open Graph consumers (WhatsApp, LinkedIn, Facebook…). */
export const size = { width: 1200, height: 630 };

export const contentType = 'image/png';

/**
 * The image shown when a link to Templr is shared: the white logo
 * (`public/logo.png`) centered on the dark background of the app.
 */
export default async function OpengraphImage() {
	const logo = await readFile(join(process.cwd(), 'public/logo.png'));
	const src = `data:image/png;base64,${logo.toString('base64')}`;

	return new ImageResponse(
		<div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0a0a0a' }}>
			{/* biome-ignore lint/performance/noImgElement: ImageResponse renders plain elements, not next/image. */}
			<img src={src} alt='' width={420} height={420} />
		</div>,
		size
	);
}
