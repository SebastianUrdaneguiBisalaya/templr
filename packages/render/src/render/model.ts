/**
 * The document model of a template, in full: every node and mark the editor
 * allows, with their attributes and the children each node may hold. Unlike
 * {@link templateDocumentSchema}, which only checks the shape of TipTap JSON,
 * it describes exactly what a valid document is, so documents written outside
 * the editor (by the AI through the MCP or by the REST API) can be checked
 * before they are stored, and its JSON Schema tells them how to write one.
 *
 * Style values may reference the brand kit's tokens (`var(--brand-primary)`)
 * and the sections of the library ({@link fillSection}) are made of these
 * same nodes, so both are part of the model. Pure, so the editor, the API and
 * the MCP share it.
 *
 * @module
 */

import { getSchema } from '@tiptap/core';
import { z } from 'zod';
import { failure, fromZodError, RenderError, success } from '../errors';
import type { RenderResult } from '../types';
import { DARK_COLORS_KEY, darkColorsSchema } from './dark-mode';
import {
	COMPONENT_NODE_TYPE,
	CONTAINER_BLOCK_NODE_TYPE,
	HTML_NODE_TYPE,
	SPACER_NODE_TYPE,
	spacerHeightSchema,
	type TemplateDocument,
	type TemplateNode,
	templateAttributeValueSchema,
} from './document';
import { createTemplateExtensions } from './extensions';
import { savedTemplateDocumentSchema } from './saved';
import { SOCIAL_NODE_TYPE, socialAttributesSchema } from './social';
import { templateVariableKeySchema } from './variables';

/** Inline CSS of a node or mark; any value may reference a brand token. */
const styleSchema = z
	.string()
	.nullable()
	.optional()
	.describe(
		'Inline CSS, e.g. "color:#18181b;padding:8px 0". Any value may reference a brand kit token instead of a fixed value: "var(--brand-<name>)" or, with a fallback, "var(--brand-<name>, #18181b)".'
	);

/** The alignment of a text block. */
const textAlignmentSchema = z.enum(['left', 'center', 'right', 'justify']).nullable().optional().describe('The alignment of the text.');

/** A CSS class. */
const classSchema = z.string().nullable().optional();

/** An HTML attribute of a layout node (`width`, `align`…), as text or a number. */
const htmlAttributeSchema = z.union([z.string(), z.number()]).nullable().optional();

/** The attributes of a text block: paragraph, heading, list, quote. */
const textBlockAttributes = { alignment: textAlignmentSchema, class: classSchema, style: styleSchema };

/** The HTML attributes of the layout nodes: columns, tables, body and div. */
const layoutAttributes = {
	align: htmlAttributeSchema,
	alignment: textAlignmentSchema,
	bgcolor: htmlAttributeSchema,
	border: htmlAttributeSchema,
	cellpadding: htmlAttributeSchema,
	cellspacing: htmlAttributeSchema,
	class: classSchema,
	colspan: htmlAttributeSchema,
	'data-id': htmlAttributeSchema,
	dir: htmlAttributeSchema,
	height: htmlAttributeSchema,
	id: htmlAttributeSchema,
	lang: htmlAttributeSchema,
	rowspan: htmlAttributeSchema,
	scope: htmlAttributeSchema,
	style: styleSchema,
	title: htmlAttributeSchema,
	valign: htmlAttributeSchema,
	width: htmlAttributeSchema,
};

/** A mark without attributes. */
function plainMark<const Type extends string>(type: Type, description: string) {
	return z.strictObject({ attrs: z.strictObject({}).optional(), type: z.literal(type) }).describe(description);
}

/** A mark of a text node. */
const markSchema = z
	.discriminatedUnion('type', [
		z
			.strictObject({
				attrs: z
					.strictObject({
						class: classSchema,
						href: z
							.string()
							.nullable()
							.optional()
							.describe(
								'Where the link goes: an absolute URL, e.g. "https://acme.com". Variables are not filled in URLs: a `{{brand_x}}` variable of the brand kit is, and anything else, such as the merge tag of the email provider (`{{unsubscribe_url}}`), stays as written for the provider to fill.'
							),
						rel: z.string().nullable().optional(),
						'ses:no-track': htmlAttributeSchema,
						style: styleSchema,
						target: z.string().nullable().optional(),
						title: z.string().nullable().optional(),
					})
					.optional(),
				type: z.literal('link'),
			})
			.describe('A link.'),
		plainMark('bold', 'Bold text.'),
		plainMark('italic', 'Italic text.'),
		plainMark('underline', 'Underlined text.'),
		plainMark('strike', 'Struck-through text.'),
		plainMark('code', 'Inline code.'),
		plainMark('sup', 'Superscript text.'),
		plainMark('uppercase', 'Upper-case text.'),
		z.strictObject({ attrs: z.strictObject({ style: styleSchema }).optional(), type: z.literal('preservedStyle') }).describe('Inline CSS kept from pasted content.'),
	])
	.meta({ id: 'mark' });

/** A text node: a run of text with the same marks. */
const textNodeSchema = z
	.strictObject({
		marks: z.array(markSchema).optional(),
		text: z.string().min(1).describe('The text. It may contain {{variables}}.'),
		type: z.literal('text'),
	})
	.meta({ description: 'A run of text with the same marks.', id: 'text' });

/** The inline nodes: what text blocks hold. */
const inlineNodeSchema = z
	.discriminatedUnion('type', [
		textNodeSchema,
		z.strictObject({ attrs: z.strictObject({}).optional(), type: z.literal('hardBreak') }).meta({ description: 'A line break.', id: 'hardBreak' }),
		z
			.strictObject({
				attrs: z.strictObject({
					fallback: z.string().nullable().optional().describe('What is shown when no value is given.'),
					key: templateVariableKeySchema.describe('The key of the variable, e.g. "first_name".'),
				}),
				type: z.literal('variable'),
			})
			.meta({ description: 'A variable, filled with its value when the email is rendered.', id: 'variable' }),
	])
	.meta({ id: 'inline' });

/** The children of a text block: inline nodes, possibly none. */
const inlineContentSchema = z.array(inlineNodeSchema).optional();

/**
 * A block node. Declared lazily: blocks hold other blocks, so the union refers
 * to itself through the nodes below.
 */
const blockNodeSchema: z.ZodType<TemplateNode> = z.lazy(() => blockNodeUnionSchema);

/** The children of a container node: one block or more. */
const blocksSchema = z.array(blockNodeSchema).min(1);

const paragraphSchema = z
	.strictObject({ attrs: z.strictObject(textBlockAttributes).optional(), content: inlineContentSchema, type: z.literal('paragraph') })
	.meta({ description: 'A paragraph of text.', id: 'paragraph' });

const columnSchema = z
	.strictObject({
		attrs: z.strictObject(layoutAttributes).optional(),
		content: blocksSchema,
		type: z.literal('columnsColumn'),
	})
	.meta({ description: 'A column of a columns block.', id: 'columnsColumn' });

const tableCellAttributes = z.strictObject(layoutAttributes).optional();

const tableRowSchema = z
	.strictObject({
		attrs: z.strictObject(layoutAttributes).optional(),
		content: z
			.array(
				z.discriminatedUnion('type', [
					z.strictObject({ attrs: tableCellAttributes, content: blocksSchema, type: z.literal('tableCell') }).meta({ description: 'A cell of a table.', id: 'tableCell' }),
					z.strictObject({ attrs: tableCellAttributes, content: blocksSchema, type: z.literal('tableHeader') }).meta({ description: 'A header cell of a table.', id: 'tableHeader' }),
				])
			)
			.min(1),
		type: z.literal('tableRow'),
	})
	.meta({ description: 'A row of a table.', id: 'tableRow' });

const listItemSchema = z
	.strictObject({
		attrs: z.strictObject(textBlockAttributes).optional(),
		content: z.tuple([paragraphSchema], blockNodeSchema),
		type: z.literal('listItem'),
	})
	.meta({ description: 'An item of a list: a paragraph, then any blocks.', id: 'listItem' });

/** A container node of the given type: any blocks inside, with the given attributes. */
function containerSchema<const Type extends string, const Shape extends z.ZodRawShape>(type: Type, attributes: Shape, description: string) {
	return z.strictObject({ attrs: z.strictObject(attributes).optional(), content: blocksSchema, type: z.literal(type) }).meta({ description, id: type });
}

/** A columns block with the given number of columns. */
function columnsSchema<const Type extends string>(type: Type, count: number) {
	return z
		.strictObject({
			attrs: z.strictObject(layoutAttributes).optional(),
			content: z.array(columnSchema).length(count),
			type: z.literal(type),
		})
		.meta({ description: `${count} columns side by side.`, id: type });
}

const blockNodeUnionSchema = z
	.discriminatedUnion('type', [
		paragraphSchema,
		z
			.strictObject({
				attrs: z.strictObject({ ...textBlockAttributes, level: z.number().int().min(1).max(6).optional().describe('The level of the heading, from 1 (largest) to 6.') }).optional(),
				content: inlineContentSchema,
				type: z.literal('heading'),
			})
			.meta({ description: 'A heading.', id: 'heading' }),
		z
			.strictObject({
				attrs: z.strictObject({ ...textBlockAttributes, start: z.number().int().optional(), type: z.string().nullable().optional() }).optional(),
				content: z.array(listItemSchema).min(1),
				type: z.literal('orderedList'),
			})
			.meta({ description: 'A numbered list.', id: 'orderedList' }),
		z
			.strictObject({ attrs: z.strictObject(textBlockAttributes).optional(), content: z.array(listItemSchema).min(1), type: z.literal('bulletList') })
			.meta({ description: 'A bulleted list.', id: 'bulletList' }),
		containerSchema('blockquote', textBlockAttributes, 'A quote.'),
		z
			.strictObject({
				attrs: z.strictObject({ ...textBlockAttributes, language: z.string().optional(), theme: z.string().optional() }).optional(),
				content: z.array(textNodeSchema).optional(),
				type: z.literal('codeBlock'),
			})
			.meta({ description: 'A block of code.', id: 'codeBlock' }),
		z
			.strictObject({
				attrs: z
					.strictObject({
						alignment: z.enum(['left', 'center', 'right']).nullable().optional().describe('Where the button is placed.'),
						class: classSchema,
						href: z
							.string()
							.optional()
							.describe(
								'Where the button goes: an absolute URL. Variables are not filled in URLs: a `{{brand_x}}` variable of the brand kit is, and anything else, such as the merge tag of the email provider (`{{unsubscribe_url}}`), stays as written for the provider to fill.'
							),
						style: styleSchema,
					})
					.optional(),
				content: inlineContentSchema,
				type: z.literal('button'),
			})
			.meta({ description: 'A button: a link styled as a button. Its text is its content; only the bold mark is allowed.', id: 'button' }),
		z
			.strictObject({
				attrs: z
					.strictObject({
						alignment: z.enum(['left', 'center', 'right']).nullable().optional().describe('Where the image is placed.'),
						alt: z.string().optional().describe('The alternative text of the image.'),
						class: classSchema,
						height: z.union([z.string(), z.number()]).optional().describe('The height, e.g. "200", or "auto".'),
						href: z.string().nullable().optional().describe('Where the image links to, or null for no link.'),
						src: z.string().optional().describe('The absolute URL of the image (PNG, JPG or GIF).'),
						style: styleSchema,
						width: z.union([z.string(), z.number()]).optional().describe('The width, e.g. "600", or "auto".'),
					})
					.optional(),
				type: z.literal('image'),
			})
			.meta({ description: 'An image.', id: 'image' }),
		z
			.strictObject({ attrs: z.strictObject({ class: classSchema, style: styleSchema }).optional(), type: z.literal('horizontalRule') })
			.meta({ description: 'A horizontal divider.', id: 'horizontalRule' }),
		containerSchema('section', { class: classSchema, style: styleSchema }, 'A section: blocks grouped with their own background, padding and border.'),
		containerSchema('container', {}, 'A container of blocks.'),
		containerSchema(CONTAINER_BLOCK_NODE_TYPE, { class: classSchema, style: styleSchema }, 'A centered box with a maximum width (its style width) that holds blocks.'),
		containerSchema('body', layoutAttributes, 'The body of the email.'),
		containerSchema('div', layoutAttributes, 'A generic container of blocks.'),
		columnsSchema('twoColumns', 2),
		columnsSchema('threeColumns', 3),
		columnsSchema('fourColumns', 4),
		z.strictObject({ attrs: z.strictObject(layoutAttributes).optional(), content: z.array(tableRowSchema).min(1), type: z.literal('table') }).meta({ description: 'A table.', id: 'table' }),
		z.strictObject({ attrs: z.strictObject({}).optional(), type: z.literal('previewText') }).meta({ description: 'The preview text of the email.', id: 'previewText' }),
		z
			.strictObject({
				attrs: z
					.strictObject({
						data: z
							.object({ [DARK_COLORS_KEY]: darkColorsSchema.optional() })
							.catchall(templateAttributeValueSchema)
							.optional()
							.describe('The settings of the email: its theme styles and dark mode colors.'),
					})
					.optional(),
				type: z.literal('globalContent'),
			})
			.meta({ description: 'The settings of the whole email, such as its dark mode colors.', id: 'globalContent' }),
		z
			.strictObject({
				attrs: z.strictObject({ componentId: z.string().nullable().optional().describe('The ID of a reusable component of the workspace.') }).optional(),
				type: z.literal(COMPONENT_NODE_TYPE),
			})
			.meta({ description: 'A reusable component of the workspace (a header, a footer…), referenced by its ID.', id: COMPONENT_NODE_TYPE }),
		z
			.strictObject({ attrs: z.strictObject({ html: z.string().optional().describe('The HTML, with its CSS.') }).optional(), type: z.literal(HTML_NODE_TYPE) })
			.meta({ description: 'HTML kept as it is, apart from sanitization.', id: HTML_NODE_TYPE }),
		z
			.strictObject({ attrs: z.strictObject({ height: spacerHeightSchema.optional().describe('The height in pixels.') }).optional(), type: z.literal(SPACER_NODE_TYPE) })
			.meta({ description: 'Empty vertical space.', id: SPACER_NODE_TYPE }),
		z
			.strictObject({ attrs: z.strictObject(socialAttributesSchema.shape).optional(), type: z.literal(SOCIAL_NODE_TYPE) })
			.meta({ description: "Icons linking to social networks; set brandLinks to use the brand kit's links.", id: SOCIAL_NODE_TYPE }),
	])
	.meta({ id: 'block' });

/**
 * A template document, in full: every node the editor allows, with its
 * attributes and the children it may hold. Validate external documents with
 * {@link validateTemplateDocument}, which also applies the rules of
 * {@link savedTemplateDocumentSchema} and the editor schema.
 */
export const templateDocumentModelSchema = z
	.strictObject({
		content: z.array(blockNodeSchema).min(1).describe('The blocks of the email, top to bottom.'),
		type: z.literal('doc'),
	})
	.meta({
		description: 'A Templr email template: TipTap JSON with a "doc" root. Styles may reference brand kit tokens with var(--brand-<name>).',
		id: 'templateDocument',
		title: 'Template document',
	});

/**
 * The JSON Schema (draft 2020-12) of {@link templateDocumentModelSchema}, for
 * clients that write documents, such as the AI through the MCP. It describes
 * the input: attributes with a default may be left out.
 */
export function templateDocumentJsonSchema() {
	return z.toJSONSchema(templateDocumentModelSchema, { io: 'input', target: 'draft-2020-12' });
}

/** A JSON value, as a parsed document is. */
type JsonValue = z.output<typeof templateAttributeValueSchema>;

/**
 * Writes the path of an issue from the node that holds it: the path to the
 * node, its type, then the rest, e.g. `content.2.content.0 (text) › marks.0.type`.
 */
function nodeIssuePath(document: JsonValue): (path: readonly PropertyKey[]) => string {
	return path => {
		let value: JsonValue | undefined = document;
		let node = { length: 0, type: '' };
		path.forEach((key, index) => {
			value = childOf(value, key);
			const type = typeOf(value);
			if (type !== null && path[index - 1] === 'content') node = { length: index + 1, type };
		});
		const nodePath = path.slice(0, node.length).map(String).join('.');
		const rest = path.slice(node.length).map(String).join('.');
		if (node.length === 0) return rest;
		return `${nodePath} (${node.type})${rest === '' ? '' : ` › ${rest}`}`;
	};
}

/** The child of a JSON value at a key, if any. */
function childOf(value: JsonValue | undefined, key: PropertyKey): JsonValue | undefined {
	if (Array.isArray(value)) return typeof key === 'number' ? value[key] : undefined;
	if (value !== null && typeof value === 'object' && typeof key === 'string') return value[key];
	return undefined;
}

/** The `type` of a node, or `null` when the value is not one. */
function typeOf(value: JsonValue | undefined): string | null {
	if (value === null || value === undefined || typeof value !== 'object' || Array.isArray(value)) return null;
	return typeof value.type === 'string' ? value.type : null;
}

/** The schema of the editor, built once. */
let editorSchema: ReturnType<typeof getSchema> | null = null;

/**
 * Checks every block against the editor schema, for the rules the model does
 * not describe (e.g. which marks a button allows).
 */
function checkEditorSchema(document: TemplateDocument): readonly string[] {
	editorSchema ??= getSchema(createTemplateExtensions());
	const schema = editorSchema;
	return document.content.flatMap((block, index) => {
		try {
			schema.nodeFromJSON(block).check();
			return [];
		} catch (error) {
			return [`content.${index} (${block.type}): ${error instanceof Error ? error.message : String(error)}`];
		}
	});
}

/**
 * Validates a template document written outside the editor, e.g. by the AI
 * through the MCP or sent to the REST API, before it is stored: it must match
 * the document model ({@link templateDocumentModelSchema}), the rules of a
 * saved document ({@link savedTemplateDocumentSchema}) and the editor schema.
 * Every issue names the block it is in, e.g.
 * `content.1 (heading) › attrs.level: Too big: expected number to be <=6`.
 *
 * @example
 * ```ts
 * const result = validateTemplateDocument(JSON.parse(body));
 * if (!result.ok) return console.error(result.error.issues);
 * await save(result.data);
 * ```
 *
 * @param input - The document, as parsed JSON.
 * @returns The document, or an `invalid_document` error with every issue found.
 */
export function validateTemplateDocument(input: z.input<typeof templateAttributeValueSchema>): RenderResult<TemplateDocument> {
	const json = templateAttributeValueSchema.safeParse(input);
	if (!json.success) return failure(fromZodError('invalid_document', 'The template document is not JSON.', json.error));

	const model = templateDocumentModelSchema.safeParse(json.data);
	if (!model.success) return failure(fromZodError('invalid_document', 'The template document does not match the document model.', model.error, nodeIssuePath(json.data)));

	const saved = savedTemplateDocumentSchema.safeParse(model.data);
	if (!saved.success) return failure(fromZodError('invalid_document', 'The template document breaks the rules of a saved document.', saved.error));

	const issues = checkEditorSchema(saved.data);
	if (issues.length > 0) return failure(new RenderError('invalid_document', 'The template document does not match the editor schema.', { issues }));

	return success(saved.data);
}
