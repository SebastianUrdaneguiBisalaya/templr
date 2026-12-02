/**
 * Uploads the PNG social icons generated at build time (`public/social`) to
 * the instance's bucket when one is configured, so emails load them from
 * `S3_PUBLIC_URL` instead of the instance, which may not be public. Called
 * once at server startup (`instrumentation.ts`); failures are logged and
 * never stop the server.
 *
 * @module
 */

import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { type SocialIconFile, syncConfiguredSocialIcons } from '@templr/assets';
import { logger } from '@templr/logging';
import { SOCIAL_ICONS_PATH } from '@templr/templates/schemas';

const log = logger.child({ module: 'social-icons' });

/** Reads every PNG icon under `public/social`, keyed by its path in the bucket (`social/<style>/<network>.png`). */
async function readIcons(): Promise<SocialIconFile[]> {
	const folder = join(process.cwd(), 'public', SOCIAL_ICONS_PATH);
	const entries = await readdir(folder, { recursive: true });
	const pngs = entries.filter(entry => entry.endsWith('.png'));
	return await Promise.all(pngs.map(async entry => ({ body: new Uint8Array(await readFile(join(folder, entry))), key: `${SOCIAL_ICONS_PATH.slice(1)}/${entry.split('\\').join('/')}` })));
}

/** Uploads the social icons to the bucket, if one is configured and this icon set is not there yet. */
export async function uploadSocialIcons(): Promise<void> {
	try {
		const synced = await syncConfiguredSocialIcons(await readIcons());
		if (!synced.ok) log.error({ err: synced.error }, 'Could not upload the social icons to the bucket');
		else if (synced.data.uploaded > 0) log.info({ uploaded: synced.data.uploaded }, 'Uploaded the social icons to the bucket');
	} catch (error) {
		log.error({ err: error }, 'Could not read the social icons; run `bun run social-icons`');
	}
}
