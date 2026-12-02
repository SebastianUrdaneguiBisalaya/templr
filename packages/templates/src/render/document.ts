/**
 * Zod schemas for template documents: the TipTap JSON produced by
 * `@react-email/editor`. They validate the structure only; whether the node
 * types and their nesting are allowed is checked against the editor schema
 * at render time.
 *
 * @module
 */

import { z } from 'zod';

/** Node and mark attributes: any JSON value. */
/** Any JSON value, as node and mark attributes hold. */
export const templateAttributeValueSchema = z.json();

const attributesSchema = z.record(z.string(), templateAttributeValueSchema);

/** A mark applied to a text node (bold, link...). */
export const templateMarkSchema = z.object({
	attrs: attributesSchema.optional(),
	type: z.string().min(1),
});

/** A node of a template document, with its children. */
export const templateNodeSchema = z.object({
	attrs: attributesSchema.optional(),
	get content() {
		return z.array(templateNodeSchema).optional();
	},
	marks: z.array(templateMarkSchema).optional(),
	text: z.string().optional(),
	type: z.string().min(1),
});

/** The root of a template document. */
export const templateDocumentSchema = z.object({
	content: z.array(templateNodeSchema).min(1),
	type: z.literal('doc'),
});

/**
 * The node type of a reusable component block. A template inserts a
 * component as a node of this type; a component cannot contain one.
 */
export const COMPONENT_NODE_TYPE = 'component';

/** The document of a new template: one empty paragraph (a document needs at least one node). */
export const BLANK_TEMPLATE_DOCUMENT = { content: [{ type: 'paragraph' }], type: 'doc' } as const satisfies z.input<typeof templateDocumentSchema>;

/** A node of a template document. */
export type TemplateNode = z.output<typeof templateNodeSchema>;

/** A template document as stored: TipTap JSON with a `doc` root. */
export type TemplateDocument = z.output<typeof templateDocumentSchema>;

/**
 * Validates the document the editor holds (`editor.getJSON()`). The editor
 * keeps `undefined` in some attributes (e.g. the email styles left unset in the
 * inspector), which JSON cannot hold, so they are dropped first, as storing
 * the document as JSON would.
 *
 * @param content - The editor's document.
 */
export function parseEditorDocument(content: object) {
	return templateDocumentSchema.safeParse(JSON.parse(JSON.stringify(content)));
}
