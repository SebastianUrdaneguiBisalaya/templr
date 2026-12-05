import { describe, expect, test } from 'bun:test';
import { Editor, getSchema } from '@tiptap/core';
import { BLANK_TEMPLATE_DOCUMENT, MAX_HTML_BLOCK_BYTES, type TemplateNode } from './document';
import { createTemplateExtensions } from './extensions';
import { templateDocumentJsonSchema, validateTemplateDocument } from './model';
import { fillSection, type SectionInput } from './sections';

const extensions = createTemplateExtensions();
const schema = getSchema(extensions);

/** The document the editor holds after loading the given one, as it is saved (JSON). */
function saveThroughEditor(content: readonly TemplateNode[]): TemplateNode {
	const editor = new Editor({ content: { content: [...content], type: 'doc' }, element: null, extensions });
	try {
		return JSON.parse(JSON.stringify(editor.getJSON()));
	} finally {
		editor.destroy();
	}
}

/** The issues of an invalid document, or an empty list when it is valid. */
function issuesOf(document: Parameters<typeof validateTemplateDocument>[0]): readonly string[] {
	const result = validateTemplateDocument(document);
	return result.ok ? [] : result.error.issues;
}

const image = { alt: 'Photo', src: 'https://cdn.acme.test/photo.png' };
const SECTIONS: readonly SectionInput[] = [
	{ content: { button: { href: 'https://acme.test', label: 'Shop' }, image, text: 'New colors.', title: 'Spring' }, key: 'hero' },
	{ content: { button: { href: 'https://acme.test', label: 'Join' }, text: 'It takes a minute.', title: 'Join' }, key: 'callToAction' },
	{ content: { products: [1, 2, 3].map(n => ({ image, link: { href: `https://acme.test/${n}`, label: 'Buy' }, name: `P${n}`, price: '$9' })), title: 'Best' }, key: 'productGrid' },
	{ content: { author: 'John Doe', avatar: image, quote: 'Great.', role: 'CEO' }, key: 'testimonial' },
	{ content: { notice: '© 2026 Acme.', unsubscribe: { href: 'https://acme.test/unsubscribe', label: 'Unsubscribe' } }, key: 'legalFooter' },
];

describe('validateTemplateDocument with editor documents', () => {
	test('accepts every block the editor creates, with its default attributes and children', () => {
		const blocks = Object.values(schema.nodes).filter(type => type.isInGroup('block'));
		expect(blocks.length).toBeGreaterThan(20);
		for (const type of blocks) {
			const node = type.createAndFill();
			if (node === null) throw new Error(`The editor cannot create ${type.name}.`);
			expect({ issues: issuesOf({ content: [node.toJSON()], type: 'doc' }), type: type.name }).toEqual({ issues: [], type: type.name });
		}
	});

	test('accepts text with every mark and the inline nodes', () => {
		// The code mark excludes every other mark, so each mark is on its own text.
		const texts = Object.values(schema.marks).map(type => schema.text(`${type.name} `, [type.create()]));
		const paragraph = schema.nodes.paragraph?.create(
			null,
			[...texts, schema.nodes.variable?.create({ key: 'name' }), schema.nodes.hardBreak?.create()].flatMap(node => (node ? [node] : []))
		);
		expect(issuesOf({ content: [paragraph?.toJSON()], type: 'doc' })).toEqual([]);
	});

	test('accepts the blank document and every section, as the editor saves them', () => {
		expect(issuesOf(saveThroughEditor(BLANK_TEMPLATE_DOCUMENT.content))).toEqual([]);
		for (const section of SECTIONS) {
			const nodes = fillSection(section);
			if (!nodes.ok) throw nodes.error;
			expect(issuesOf({ content: [...nodes.data], type: 'doc' })).toEqual([]);
			expect(issuesOf(saveThroughEditor(nodes.data))).toEqual([]);
		}
	});

	test('accepts brand token references in styles', () => {
		const document = {
			content: [{ attrs: { style: 'color:var(--brand-primary, #18181b);font-family:var(--brand-font-body)' }, content: [{ text: 'Hi', type: 'text' }], type: 'paragraph' }],
			type: 'doc',
		};
		expect(issuesOf(document)).toEqual([]);
	});
});

describe('validateTemplateDocument with invalid documents', () => {
	test('rejects an empty document and a wrong root', () => {
		expect(issuesOf({ content: [], type: 'doc' })).not.toEqual([]);
		expect(issuesOf({ content: [{ type: 'paragraph' }], type: 'page' })).not.toEqual([]);
	});

	test('names the block of an unknown node type', () => {
		expect(issuesOf({ content: [{ type: 'paragraph' }, { type: 'video' }], type: 'doc' })).toEqual([expect.stringContaining('content.1 (video)')]);
	});

	test('names the block of an invalid attribute, however deep', () => {
		const document = {
			content: [
				{
					content: [
						{ attrs: { level: 2 }, content: [{ text: 'Title', type: 'text' }], type: 'heading' },
						{ attrs: { level: 7 }, content: [{ text: 'Hi', type: 'text' }], type: 'heading' },
					],
					type: 'section',
				},
			],
			type: 'doc',
		};
		expect(issuesOf(document)).toEqual([expect.stringMatching(/^content\.0\.content\.1 \(heading\) › attrs\.level: /)]);
	});

	test('rejects unknown attributes and marks', () => {
		expect(issuesOf({ content: [{ attrs: { colour: 'red' }, type: 'paragraph' }], type: 'doc' })).toEqual([expect.stringContaining('content.0 (paragraph) › attrs')]);
		expect(issuesOf({ content: [{ content: [{ marks: [{ type: 'blink' }], text: 'Hi', type: 'text' }], type: 'paragraph' }], type: 'doc' })).toEqual([
			expect.stringContaining('content.0.content.0 (text) › marks.0'),
		]);
	});

	test('rejects children a node cannot hold', () => {
		expect(issuesOf({ content: [{ content: [{ type: 'paragraph' }], type: 'paragraph' }], type: 'doc' })).not.toEqual([]);
		expect(issuesOf({ content: [{ content: [{ content: [{ type: 'paragraph' }], type: 'columnsColumn' }], type: 'twoColumns' }], type: 'doc' })).toEqual([
			expect.stringContaining('content.0 (twoColumns) › content'),
		]);
	});

	test('rejects what the editor schema forbids', () => {
		const button = { content: [{ marks: [{ type: 'italic' }], text: 'Go', type: 'text' }], type: 'button' };
		expect(issuesOf({ content: [{ type: 'paragraph' }, button], type: 'doc' })).toEqual([expect.stringContaining('content.1 (button)')]);
	});

	test('rejects invalid variables, spacers, social blocks and HTML blocks', () => {
		expect(issuesOf({ content: [{ content: [{ attrs: { key: '1st' }, type: 'variable' }], type: 'paragraph' }], type: 'doc' })).not.toEqual([]);
		expect(issuesOf({ content: [{ attrs: { height: 0 }, type: 'spacer' }], type: 'doc' })).not.toEqual([]);
		expect(issuesOf({ content: [{ attrs: { size: 500 }, type: 'social' }], type: 'doc' })).not.toEqual([]);
		expect(issuesOf({ content: [{ attrs: { html: 'x'.repeat(MAX_HTML_BLOCK_BYTES + 1) }, type: 'htmlBlock' }], type: 'doc' })).not.toEqual([]);
	});
});

describe('templateDocumentJsonSchema', () => {
	test('describes every node of the model', () => {
		const jsonSchema = templateDocumentJsonSchema();
		const definitions = Object.keys(jsonSchema.$defs ?? {});
		for (const type of ['paragraph', 'heading', 'section', 'twoColumns', 'image', 'button', 'spacer', 'social', 'variable', 'text', 'mark']) {
			expect(definitions).toContain(type);
		}
		expect(JSON.stringify(jsonSchema)).toContain('var(--brand-');
	});
});
