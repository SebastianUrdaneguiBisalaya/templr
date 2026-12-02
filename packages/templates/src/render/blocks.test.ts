import { describe, expect, test } from 'bun:test';
import { EDITOR_THEMES, setGlobalStyles, themeStylesToPanelOverrides } from '@react-email/editor/plugins';
import { Editor } from '@tiptap/core';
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
});

describe('inspector styles', () => {
	test('renders the style a block was given in the inspector', async () => {
		const html = await render(doc({ attrs: { style: 'color: #ff0000; padding-left: 24px' }, content: [text('Styled')], type: 'paragraph' }));

		expect(html).toMatch(/color:#ff0000/);
		expect(html).toMatch(/padding-left:24px/);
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
