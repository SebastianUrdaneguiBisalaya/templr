import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/** The folder, inside `public`, with the HTML of the emails of the wall. */
const FOLDER = 'emails';

/**
 * The URLs of the emails of the wall: every `.html` file in `public/emails`,
 * in name order. Drop in the HTML downloaded from Templr to show it; nothing
 * else has to change. Server only.
 */
export function listEmails(): readonly string[] {
	const folder = join(process.cwd(), 'public', FOLDER);
	if (!existsSync(folder)) return [];
	return readdirSync(folder)
		.filter(name => name.endsWith('.html'))
		.sort()
		.map(name => `/${FOLDER}/${encodeURIComponent(name)}`);
}
