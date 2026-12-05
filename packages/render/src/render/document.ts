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

/**
 * The node type of an HTML block: HTML (with its CSS) the user pastes, kept
 * as-is apart from sanitization. The HTML is in its `html` attribute.
 */
export const HTML_NODE_TYPE = 'htmlBlock';

/** The largest HTML an HTML block may hold, in bytes (UTF-8): 50 KB. */
export const MAX_HTML_BLOCK_BYTES = 50 * 1024;

/**
 * The node type of the Container block: a centered box with a maximum width, like
 * React Email's `Container`. Its type is not `container`, which is the single
 * wrapper of the whole email.
 */
export const CONTAINER_BLOCK_NODE_TYPE = 'containerBlock';

/** The maximum width of a new Container block. */
export const DEFAULT_CONTAINER_BLOCK_WIDTH = '480px';

/** The node type of a spacer: empty vertical space, as tall as its `height` attribute (pixels). */
export const SPACER_NODE_TYPE = 'spacer';

/** The height of a new spacer, in pixels. */
export const DEFAULT_SPACER_HEIGHT = 32;

/** The shortest spacer, in pixels. */
export const MIN_SPACER_HEIGHT = 1;

/** The tallest spacer, in pixels. */
export const MAX_SPACER_HEIGHT = 400;

/** The height of a spacer: whole pixels from {@link MIN_SPACER_HEIGHT} to {@link MAX_SPACER_HEIGHT}. */
export const spacerHeightSchema = z.number().int().min(MIN_SPACER_HEIGHT).max(MAX_SPACER_HEIGHT);

/**
 * How many spacers of a document have a height outside
 * {@link spacerHeightSchema}. A spacer without a height uses
 * {@link DEFAULT_SPACER_HEIGHT}.
 *
 * @param document - A template document.
 */
export function countInvalidSpacers(document: TemplateDocument): number {
	const invalid = (node: TemplateNode) => node.type === SPACER_NODE_TYPE && node.attrs?.height !== undefined && !spacerHeightSchema.safeParse(node.attrs.height).success;
	const count = (nodes: readonly TemplateNode[]): number => nodes.reduce((total, node) => total + (invalid(node) ? 1 : 0) + count(node.content ?? []), 0);
	return count(document.content);
}

/**
 * The HTML of an HTML block, or an empty string when it has none.
 *
 * @param node - A node of type {@link HTML_NODE_TYPE}.
 */
export function htmlOf(node: TemplateNode): string {
	const html = node.attrs?.html;
	return typeof html === 'string' ? html : '';
}

/**
 * The size of an HTML block's HTML in bytes (UTF-8), as checked against
 * {@link MAX_HTML_BLOCK_BYTES}.
 *
 * @param html - The HTML of the block.
 */
export function htmlBlockBytes(html: string): number {
	return new TextEncoder().encode(html).length;
}

/**
 * How many HTML blocks of a document hold more than
 * {@link MAX_HTML_BLOCK_BYTES}.
 *
 * @param document - A template document.
 */
export function countOversizedHtmlBlocks(document: TemplateDocument): number {
	const count = (nodes: readonly TemplateNode[]): number =>
		nodes.reduce((total, node) => total + (node.type === HTML_NODE_TYPE && htmlBlockBytes(htmlOf(node)) > MAX_HTML_BLOCK_BYTES ? 1 : 0) + count(node.content ?? []), 0);
	return count(document.content);
}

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
