/**
 * What an asset folder may be called.
 *
 * @module
 */

import { z } from 'zod';

/** The longest folder name. */
export const MAX_FOLDER_NAME_LENGTH = 80;

export const folderInputSchema = z.object({
	/** The folder's name, unique in its workspace whatever its case. */
	name: z
		.string()
		.trim()
		.min(1, { error: 'The folder name is empty.' })
		.max(MAX_FOLDER_NAME_LENGTH, { error: `The folder name must be at most ${MAX_FOLDER_NAME_LENGTH} characters.` }),
});

/** A new folder, or a new name for one. */
export type FolderInput = z.input<typeof folderInputSchema>;
