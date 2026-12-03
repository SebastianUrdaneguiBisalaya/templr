/**
 * The validation of a template document before it is stored. Pure, so it can
 * be tested without a database.
 *
 * @module
 */

import { parseDarkColors } from './dark-mode';
import { countInvalidSpacers, countOversizedHtmlBlocks, MAX_HTML_BLOCK_BYTES, MAX_SPACER_HEIGHT, MIN_SPACER_HEIGHT, templateDocumentSchema } from './document';
import { countInvalidSocialBlocks } from './social';
import { listInvalidVariableKeys } from './variables';

/**
 * A document to save: valid, every variable key follows the key rule and no
 * HTML block is larger than {@link MAX_HTML_BLOCK_BYTES} and every spacer
 * height is in range ({@link spacerHeightSchema}) and every social block is
 * valid ({@link socialAttributesSchema}). Templates, components and platform
 * templates validate their documents with it.
 */
export const savedTemplateDocumentSchema = templateDocumentSchema.superRefine((document, context) => {
	for (const key of listInvalidVariableKeys(document)) {
		context.addIssue({ code: 'custom', message: `Invalid variable key: ${key}. Use letters, digits and _, starting with a letter or _.`, path: ['content'] });
	}
	const oversized = countOversizedHtmlBlocks(document);
	if (oversized > 0) {
		context.addIssue({ code: 'custom', message: `${oversized} HTML block(s) larger than ${MAX_HTML_BLOCK_BYTES / 1024} KB.`, path: ['content'] });
	}
	const invalidSocialBlocks = countInvalidSocialBlocks(document);
	if (invalidSocialBlocks > 0) {
		context.addIssue({ code: 'custom', message: `${invalidSocialBlocks} social block(s) with invalid networks, links (http or https URLs), icon size or style.`, path: ['content'] });
	}
	if (!parseDarkColors(document).success) {
		context.addIssue({ code: 'custom', message: 'Invalid dark mode colors: use hex colors, #rrggbb, for background, text, link, buttonBackground and buttonText.', path: ['content'] });
	}
	const invalidSpacers = countInvalidSpacers(document);
	if (invalidSpacers > 0) {
		context.addIssue({ code: 'custom', message: `${invalidSpacers} spacer(s) with a height that is not a whole number from ${MIN_SPACER_HEIGHT} to ${MAX_SPACER_HEIGHT} px.`, path: ['content'] });
	}
});
