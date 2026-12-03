/**
 * `@templr/components/schemas`: input and stored-row validation of
 * components. Pure, without the database or auth, so it can be imported
 * where those must not load and tested on its own.
 *
 * @module
 */

import { sortablePageQuerySchema } from '@templr/database/pagination';
import type { components } from '@templr/database/schema';
import { COMPONENT_NODE_TYPE, savedTemplateDocumentSchema, type TemplateDocument, type TemplateNode, templateDocumentSchema } from '@templr/templates/schemas';
import { z } from 'zod';
import { ComponentsError, type ComponentsResult, failure, fromZodError, success } from '../errors';

/** The longest component name accepted. */
export const MAX_COMPONENT_NAME_LENGTH = 200;

/** A component name: trimmed, not empty. */
export const componentNameSchema = z.string().trim().min(1).max(MAX_COMPONENT_NAME_LENGTH);

/** A component id. Anything else is reported as `not_found`. */
export const componentIdSchema = z.uuid();

/** Whether a node or any of its children is a component block. */
function containsComponent(nodes: readonly TemplateNode[]): boolean {
	return nodes.some(node => node.type === COMPONENT_NODE_TYPE || (node.content !== undefined && containsComponent(node.content)));
}

/**
 * A component document to save: a valid template document (variable keys
 * included) that does not contain another component.
 */
export const componentDocumentSchema = savedTemplateDocumentSchema.superRefine((document, context) => {
	if (containsComponent(document.content)) context.addIssue({ code: 'custom', message: 'A component cannot contain another component.', path: ['content'] });
});

/** The fields of a new component. */
export const createComponentInputSchema = z.object({
	document: componentDocumentSchema,
	name: componentNameSchema,
});

/** The fields of a component update; at least one is required. */
export const updateComponentInputSchema = z
	.object({
		document: componentDocumentSchema.optional(),
		name: componentNameSchema.optional(),
	})
	.refine(input => input.document !== undefined || input.name !== undefined, { message: 'Nothing to update.' });

/** The fields of a new component. */
export type CreateComponentInput = z.input<typeof createComponentInputSchema>;

/** The fields of a component update. */
export type UpdateComponentInput = z.input<typeof updateComponentInputSchema>;

/** The `cursor`, `limit` and `order` by last update (`desc` by default, or `asc`) search params of a component list. */
export const componentListQuerySchema = sortablePageQuerySchema;

/** A component without its document, as listed. */
export interface ComponentSummary {
	readonly createdAt: Date;
	readonly id: string;
	readonly name: string;
	readonly updatedAt: Date;
	readonly workspaceId: string;
}

/** A component with its validated document. */
export interface Component extends ComponentSummary {
	readonly document: TemplateDocument;
}

/** A `components` row as read from the database; `document` is untyped JSON. */
export type ComponentRow = typeof components.$inferSelect;

function fromInputError(error: z.ZodError): ComponentsError {
	const documentInvalid = error.issues.some(issue => issue.path[0] === 'document');
	return documentInvalid ? fromZodError('invalid_document', 'The component document is invalid.', error) : fromZodError('invalid_input', 'The component is invalid.', error);
}

/**
 * Validates the input of a new component. Document problems (a component
 * inside it included) are reported as `invalid_document`; every other
 * problem as `invalid_input`.
 *
 * @param input - The raw input.
 */
export function parseCreateComponentInput(input: CreateComponentInput): ComponentsResult<z.output<typeof createComponentInputSchema>> {
	const parsed = createComponentInputSchema.safeParse(input);
	return parsed.success ? success(parsed.data) : failure(fromInputError(parsed.error));
}

/**
 * Validates the input of a component update, reported like {@link parseCreateComponentInput}.
 *
 * @param input - The raw input.
 */
export function parseUpdateComponentInput(input: UpdateComponentInput): ComponentsResult<z.output<typeof updateComponentInputSchema>> {
	const parsed = updateComponentInputSchema.safeParse(input);
	return parsed.success ? success(parsed.data) : failure(fromInputError(parsed.error));
}

/**
 * Validates a component id; malformed ids are reported as `not_found`, so
 * they look the same as missing components.
 *
 * @param id - The id from the request.
 */
export function parseComponentId(id: string): ComponentsResult<string> {
	const parsed = componentIdSchema.safeParse(id);
	return parsed.success ? success(parsed.data) : failure(new ComponentsError('not_found', 'Component not found.'));
}

/**
 * Validates a stored row, so a corrupted document never leaves the package.
 *
 * @param row - The row as read from the database.
 * @returns The component, or `invalid_document` when the stored document does not match the schema.
 */
export function toComponent(row: ComponentRow): ComponentsResult<Component> {
	const document = templateDocumentSchema.safeParse(row.document);
	if (!document.success) return failure(fromZodError('invalid_document', 'The stored component document is invalid.', document.error));
	return success({ ...row, document: document.data });
}
