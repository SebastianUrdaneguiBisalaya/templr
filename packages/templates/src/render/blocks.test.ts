import { describe, expect, test } from 'bun:test';
import { EDITOR_THEMES, setGlobalStyles, themeStylesToPanelOverrides } from '@react-email/editor/plugins';
import { Editor } from '@tiptap/core';
import { savedTemplateDocumentSchema } from '../manage/schemas';
import { parseEditorDocument, type TemplateNode } from './document';
import { createTemplateExtensions, TEMPLATE_THEME } from './extensions';
import { type RenderTemplateInput, renderTemplate } from './render';

type DocumentInput = RenderTemplateInput['document'];

const text = (value: string): TemplateNode => ({ text: value, type: 'text' });
const paragraph = (...content: TemplateNode[]): TemplateNode => ({ content, type: 'paragraph' });
const column = (value: string): TemplateNode => ({ content: [paragraph(text(value))], type: 'columnsColumn' });
const doc = (...content: TemplateNode[]): DocumentInput => ({ content, type: 'doc' });

async function render(document: DocumentInput) {
	const result = await renderTemplate({ document });
	if (!result.ok) throw result.error;
	return result.data.html;
}

describe('editor blocks', () => {
	test('renders every block of the / menu', async () => {
		const html = await render(
			doc(
				{ content: [{ content: [paragraph(text('Bullet'))], type: 'listItem' }], type: 'bulletList' },
				{ content: [{ content: [paragraph(text('Numbered'))], type: 'listItem' }], type: 'orderedList' },
				{ content: [paragraph(text('Quoted'))], type: 'blockquote' },
				{ content: [text('const a = 1;')], type: 'codeBlock' },
				{ content: [column('A'), column('B'), column('C')], type: 'threeColumns' },
				{ content: [column('1'), column('2'), column('3'), column('4')], type: 'fourColumns' }
			)
		);

		expect(html).toContain('<ul');
		expect(html).toContain('<ol');
		expect(html).toContain('<blockquote');
		expect(html).toContain('Quoted');
		expect(html).toContain('<pre');
		expect(html.match(/data-id="__react-email-column"/g)?.length).toBeGreaterThanOrEqual(7);
	});

	test('renders inline code applied to text', async () => {
		const html = await render(doc(paragraph(text('Run '), { marks: [{ type: 'code' }], text: 'npm install', type: 'text' })));

		expect(html).toMatch(/<code[^>]*>npm install<\/code>/);
	});
});

describe('inspector styles', () => {
	test('renders the style a block was given in the inspector', async () => {
		const html = await render(doc({ attrs: { style: 'color: #ff0000; padding-left: 24px' }, content: [text('Styled')], type: 'paragraph' }));

		expect(html).toMatch(/color:#ff0000/);
		expect(html).toMatch(/padding-left:24px/);
	});

	test('renders the border radius and border an image was given in the inspector, over the theme', async () => {
		const html = await render(doc({ attrs: { src: 'https://templr.test/a.png', style: 'border-radius:32px;border-width:2px;border-style:solid' }, type: 'image' }));
		const image = html.match(/<img[^>]*>/)?.[0] ?? '';

		expect(image).toContain('border-radius:32px');
		expect(image).not.toContain('border-radius:8px');
		expect(image).toContain('border-width:2px');
	});

	test('renders the alignment of an image, centered by default', async () => {
		const cell = async (alignment?: string) => {
			const html = await render(doc({ attrs: { src: 'https://templr.test/a.png', ...(alignment ? { alignment } : {}) }, type: 'image' }));
			return html.match(/<td align="(\w+)"><img[^>]*>/);
		};

		const centered = await cell();
		expect(centered?.[1]).toBe('center');
		expect(centered?.[0]).toContain('margin-left:auto;margin-right:auto');
		const right = await cell('right');
		expect(right?.[1]).toBe('right');
		expect(right?.[0]).toContain('margin-left:auto;margin-right:0');
		const left = await cell('left');
		expect(left?.[1]).toBe('left');
		expect(left?.[0]).not.toContain('margin-left:auto');
	});

	test('renders the email styles set in the inspector', async () => {
		const editor = new Editor({ content: doc(paragraph(text('Hi'))), element: null, extensions: createTemplateExtensions() });
		setGlobalStyles(editor, themeStylesToPanelOverrides({ body: { backgroundColor: '#123456' } }, EDITOR_THEMES[TEMPLATE_THEME]));
		const parsed = parseEditorDocument(editor.getJSON());
		editor.destroy();

		if (!parsed.success) throw parsed.error;
		expect(parsed.data.content[0]?.type).toBe('globalContent');
		expect(await render(parsed.data)).toContain('#123456');
	});
});

describe('component block', () => {
	test('is a valid block that renders nothing until components are resolved', async () => {
		const component: TemplateNode = { attrs: { componentId: '0b6f1c2e-6a3e-4d1a-9f3e-2b1d4c5e6f70' }, type: 'component' };
		const html = await render(doc(paragraph(text('Before')), component, paragraph(text('After'))));

		expect(html).toContain('Before');
		expect(html).toContain('After');
		expect(html).not.toContain('0b6f1c2e-6a3e-4d1a-9f3e-2b1d4c5e6f70');
	});

	test('saves with a component, even one that was deleted', () => {
		const deleted: TemplateNode = { attrs: { componentId: '5a4b3c2d-1e0f-4a9b-8c7d-6e5f4a3b2c1d' }, type: 'component' };
		expect(savedTemplateDocumentSchema.safeParse(doc(paragraph(text('Hi')), deleted)).success).toBeTrue();
	});
});
