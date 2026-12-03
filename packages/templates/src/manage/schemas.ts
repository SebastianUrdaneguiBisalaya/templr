/**
 * Input and stored-row validation of templates. Pure, so it can be tested
 * without a database.
 *
 * @module
 */

import { sortablePageQuerySchema } from '@templr/database/pagination';
import type { templates } from '@templr/database/schema';
import { z } from 'zod';
import { failure, fromZodError, success, TemplatesError } from '../errors';
import { parseDarkColors } from '../render/dark-mode';
import { countInvalidSpacers, countOversizedHtmlBlocks, MAX_HTML_BLOCK_BYTES, MAX_SPACER_HEIGHT, MIN_SPACER_HEIGHT, type TemplateDocument, templateDocumentSchema } from '../render/document';
import { countInvalidSocialBlocks } from '../render/social';
import { listInvalidVariableKeys } from '../render/variables';
import type { TemplatesResult } from '../types';

/** The longest template name accepted. */
export const MAX_TEMPLATE_NAME_LENGTH = 200;

/** A template name: trimmed, not empty. */
export const templateNameSchema = z.string().trim().min(1).max(MAX_TEMPLATE_NAME_LENGTH);

/** A template id. Anything else is reported as `not_found`. */
export const templateIdSchema = z.uuid();

/**
 * A document to save: valid, every variable key follows the key rule and no
 * HTML block is larger than {@link MAX_HTML_BLOCK_BYTES} and every spacer
 * height is in range ({@link spacerHeightSchema}) and every social block is
 * valid ({@link socialAttributesSchema}). Components validate
 * their documents with it too.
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

/** The fields of a new template. */
export const createTemplateInputSchema = z.object({
	document: savedTemplateDocumentSchema,
	name: templateNameSchema,
});

/** The fields of a template update; at least one is required. */
export const updateTemplateInputSchema = z
	.object({
		document: savedTemplateDocumentSchema.optional(),
		name: templateNameSchema.optional(),
	})
	.refine(input => input.document !== undefined || input.name !== undefined, { message: 'Nothing to update.' });

/** The fields of a new template. */
export type CreateTemplateInput = z.input<typeof createTemplateInputSchema>;

/** The fields of a template update. */
export type UpdateTemplateInput = z.input<typeof updateTemplateInputSchema>;

/** A template without its document, as listed. */
export interface TemplateSummary {
	readonly createdAt: Date;
	readonly id: string;
	readonly name: string;
	readonly updatedAt: Date;
	readonly workspaceId: string;
}

/** A template with its validated document. */
export interface Template extends TemplateSummary {
	readonly document: TemplateDocument;
}

/** A `templates` row as read from the database; `document` is untyped JSON. */
export type TemplateRow = typeof templates.$inferSelect;

/**
 * Validates the input of a new template. Document problems are reported as
 * `invalid_document`; every other problem as `invalid_input`.
 *
 * @param input - The raw input.
 */
export function parseCreateInput(input: CreateTemplateInput): TemplatesResult<z.output<typeof createTemplateInputSchema>> {
	const parsed = createTemplateInputSchema.safeParse(input);
	return parsed.success ? success(parsed.data) : failure(fromInputError(parsed.error));
}

/**
 * Validates the input of a template update, reported like {@link parseCreateInput}.
 *
 * @param input - The raw input.
 */
export function parseUpdateInput(input: UpdateTemplateInput): TemplatesResult<z.output<typeof updateTemplateInputSchema>> {
	const parsed = updateTemplateInputSchema.safeParse(input);
	return parsed.success ? success(parsed.data) : failure(fromInputError(parsed.error));
}

function fromInputError(error: z.ZodError): TemplatesError {
	const documentInvalid = error.issues.some(issue => issue.path[0] === 'document');
	return documentInvalid ? fromZodError('invalid_document', 'The template document is invalid.', error) : fromZodError('invalid_input', 'The template is invalid.', error);
}

/**
 * Validates a stored row, so a corrupted document never leaves the package.
 *
 * @param row - The row as read from the database.
 * @returns The template, or `invalid_document` when the stored document does not match the schema.
 */
export function toTemplate(row: TemplateRow): TemplatesResult<Template> {
	const document = templateDocumentSchema.safeParse(row.document);
	if (!document.success) return failure(fromZodError('invalid_document', 'The stored template document is invalid.', document.error));
	return success({ ...row, document: document.data });
}

/**
 * Validates a template id; malformed ids are reported as `not_found`, so they
 * look the same as missing templates.
 *
 * @param id - The id from the request.
 */
export function parseTemplateId(id: string): TemplatesResult<string> {
	const parsed = templateIdSchema.safeParse(id);
	return parsed.success ? success(parsed.data) : failure(new TemplatesError('not_found', 'Template not found.'));
}

/** The `cursor`, `limit` and `order` (`desc`, newest first by default, or `asc`) search params of a template list. */
export const templateListQuerySchema = sortablePageQuerySchema;
