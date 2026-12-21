import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/** The folder, inside `public`, with the HTML of the emails of the wall. */
const FOLDER = 'emails';

/** Fixed seed of the shuffle: the order is random-looking but the same on every render. */
const SEED = 20260221;

/** A small seeded random generator (mulberry32): numbers in [0, 1). */
function seeded(seed: number): () => number {
	let state = seed;
	return () => {
		state = (state + 0x6d2b79f5) | 0;
		let t = Math.imul(state ^ (state >>> 15), 1 | state);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/**
 * The URLs of the emails of the wall: every `.html` file in `public/emails`,
 * shuffled with a fixed seed. Drop in the HTML downloaded from Templr to show
 * it; nothing else has to change. Server only.
 */
export function listEmails(): readonly string[] {
	const folder = join(process.cwd(), 'public', FOLDER);
	if (!existsSync(folder)) return [];
	const urls = readdirSync(folder)
		.filter(name => name.endsWith('.html'))
		.sort()
		.map(name => `/${FOLDER}/${encodeURIComponent(name)}`);
	const random = seeded(SEED);
	// Fisher-Yates.
	for (let index = urls.length - 1; index > 0; index--) {
		const other = Math.floor(random() * (index + 1));
		const current = urls[index];
		const swap = urls[other];
		if (current === undefined || swap === undefined) continue;
		urls[index] = swap;
		urls[other] = current;
	}
	return urls;
}
