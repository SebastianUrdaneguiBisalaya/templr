/**
 * Zod schemas of the asset forms, built with the `t` function so the
 * validation messages shown under the fields are translated.
 *
 * @module
 */

import { MAX_FOLDER_NAME_LENGTH } from '@templr/assets/folders/schemas';
import { MAX_ASSET_DESCRIPTION_LENGTH } from '@templr/assets/schemas';
import type { Translator } from '@templr/i18n';
import { z } from 'zod';

/** Create or rename a folder: its name. */
export function folderNameFormSchema(t: Translator) {
	return z.object({
		name: z
			.string()
			.trim()
			.min(1, { error: t('assets.folders.form.nameRequired') })
			.max(MAX_FOLDER_NAME_LENGTH, { error: t('assets.folders.form.nameTooLong', { max: MAX_FOLDER_NAME_LENGTH }) }),
	});
}

/** Values of the create and rename folder forms. */
export type FolderNameValues = z.infer<ReturnType<typeof folderNameFormSchema>>;

/** Describe an image: what it shows; empty clears it. */
export function assetDetailsFormSchema(t: Translator) {
	return z.object({
		description: z
			.string()
			.trim()
			.max(MAX_ASSET_DESCRIPTION_LENGTH, { error: t('assets.details.tooLong', { max: MAX_ASSET_DESCRIPTION_LENGTH }) }),
	});
}

/** Values of the image description form. */
export type AssetDetailsValues = z.infer<ReturnType<typeof assetDetailsFormSchema>>;
