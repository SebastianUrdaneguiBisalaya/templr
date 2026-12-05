/**
 * Input and stored-row validation of templates. Pure, so it can be tested
 * without a database.
 *
 * @module
 */

import { sortablePageQuerySchema } from '@templr/database/pagination';
import type { templates } from '@templr/database/schema';
import { savedTemplateDocumentSchema, type TemplateDocument, templateAttributeValueSchema, templateDocumentSchema } from '@templr/render';
import { z } from 'zod';
import { failure, fromZodError, success, TemplatesError } from '../errors';
import type { TemplatesResult } from '../types';

/** The longest template name accepted. */
export const MAX_TEMPLATE_NAME_LENGTH = 200;

/** A template name: trimmed, not empty. */
export const templateNameSchema = z.string().trim().min(1).max(MAX_TEMPLATE_NAME_LENGTH);

/** A template id. Anything else is reported as `not_found`. */
export const templateIdSchema = z.uuid();

/** The brand kit a template renders with; `null` for the workspace's default. It must belong to the template's workspace. */
export const templateBrandKitIdSchema = z.uuid().nullable();

/** The fields of a new template. */
export const createTemplateInputSchema = z.object({
	brandKitId: templateBrandKitIdSchema.optional(),
	document: savedTemplateDocumentSchema,
	name: templateNameSchema,
});

/** The fields of a template update; at least one is required. */
export const updateTemplateInputSchema = z
	.object({
		brandKitId: templateBrandKitIdSchema.optional(),
		document: savedTemplateDocumentSchema.optional(),
		name: templateNameSchema.optional(),
	})
	.refine(input => input.brandKitId !== undefined || input.document !== undefined || input.name !== undefined, { message: 'Nothing to update.' });

/**
 * The fields of a new template written outside the editor, e.g. through the
 * REST API or the MCP. The document is any JSON here; it is checked against
 * the document model with `validateTemplateDocument` before it is stored.
 */
export const writeTemplateInputSchema = z.strictObject({
	brandKitId: templateBrandKitIdSchema.optional(),
	document: templateAttributeValueSchema,
	name: templateNameSchema,
});

/** The fields of a template update written outside the editor, like {@link writeTemplateInputSchema}; at least one is required. */
export const writeTemplateChangesSchema = z
	.strictObject({
		brandKitId: templateBrandKitIdSchema.optional(),
		document: templateAttributeValueSchema.optional(),
		name: templateNameSchema.optional(),
	})
	.refine(input => input.brandKitId !== undefined || input.document !== undefined || input.name !== undefined, { message: 'Nothing to update.' });

/** The fields of a new template. */
export type CreateTemplateInput = z.input<typeof createTemplateInputSchema>;

/** The fields of a template update. */
export type UpdateTemplateInput = z.input<typeof updateTemplateInputSchema>;

/** The validated fields of a new template, ready to store. */
export type CreateTemplateRow = z.output<typeof createTemplateInputSchema>;

/** The validated fields of a template update, ready to store. */
export type UpdateTemplateRow = z.output<typeof updateTemplateInputSchema>;

/** The fields of a new template written outside the editor. */
export type WriteTemplateInput = z.input<typeof writeTemplateInputSchema>;

/** The fields of a template update written outside the editor. */
export type WriteTemplateChanges = z.input<typeof writeTemplateChangesSchema>;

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
	/** The brand kit the template renders with; `null` for the workspace's default. */
	readonly brandKitId: string | null;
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
export function parseCreateInput(input: CreateTemplateInput): TemplatesResult<CreateTemplateRow> {
	const parsed = createTemplateInputSchema.safeParse(input);
	return parsed.success ? success(parsed.data) : failure(fromInputError(parsed.error));
}

/**
 * Validates the input of a template update, reported like {@link parseCreateInput}.
 *
 * @param input - The raw input.
 */
export function parseUpdateInput(input: UpdateTemplateInput): TemplatesResult<UpdateTemplateRow> {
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
