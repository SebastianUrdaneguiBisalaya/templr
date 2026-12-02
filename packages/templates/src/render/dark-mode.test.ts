import { describe, expect, test } from 'bun:test';
import { savedTemplateDocumentSchema } from '../manage/schemas';
import { htmlForColorMode } from './color-modes';
import { darkModeCss, GLOBAL_CONTENT_NODE_TYPE } from './dark-mode';
import type { TemplateDocument, TemplateNode } from './document';
import { renderTemplate } from './render';

const paragraph: TemplateNode = { content: [{ text: 'Hello', type: 'text' }], type: 'paragraph' };
const withColors = (darkColors: Record<string, string>): TemplateDocument => ({
	content: [{ attrs: { data: { darkColors } }, type: GLOBAL_CONTENT_NODE_TYPE }, paragraph],
	type: 'doc',
});

async function render(document: TemplateDocument) {
	const result = await renderTemplate({ document });
	if (!result.ok) throw result.error;
	return result.data.html;
}

describe('dark mode colors', () => {
	test('render without dark mode rules when none is set', async () => {
		const html = await render({ content: [paragraph], type: 'doc' });

		expect(html).not.toContain('name="color-scheme"');
		expect(html).not.toContain('data-ogsc');
		expect(await render(withColors({}))).toBe(html);
	});

	test('declare dark support and add the rules for prefers-color-scheme and Outlook when set', async () => {
		const html = await render(withColors({ background: '#121212', buttonText: '#000000', link: '#7ab7ff', text: '#eeeeee' }));
		const head = html.slice(0, html.indexOf('</head>'));

		expect(head).toContain('<meta name="color-scheme" content="light dark"/><meta name="supported-color-schemes" content="light dark"/>');
		expect(head).toMatch(/@media \(prefers-color-scheme: dark\)\{body,body > table > tbody > tr > td,body > table > tbody > tr > td > table\{background-color:#121212 !important\}/);
		expect(head).toContain('a,a span{color:#7ab7ff !important}');
		expect(head).toContain('a.button,a.button span{color:#000000 !important;-webkit-text-fill-color:#000000 !important}');
		expect(head).toContain('[data-ogsc] p');
		expect(head).toContain('[data-ogsb] body,[data-ogsb] body > table > tbody > tr > td,[data-ogsb] body > table > tbody > tr > td > table{background-color:#121212 !important}');
		expect(head).not.toContain('[data-ogsb] a.button');
	});

	test('add only the rules of the colors that are set', () => {
		const css = darkModeCss({ buttonBackground: '#ffffff' });

		expect(css).toContain('a.button{background-color:#ffffff !important}');
		expect(css).toContain('[data-ogsb] a.button{background-color:#ffffff !important}');
		expect(css).not.toContain('body');
	});

	test('show in the dark preview', async () => {
		const html = htmlForColorMode(await render(withColors({ text: '#eeeeee' })), 'dark');

		expect(html).toContain('@media (min-width: 0px){');
		expect(html).toContain(':root{color-scheme:dark}');
	});

	test('reject colors that are not #rrggbb, and unknown names, when saving and rendering', async () => {
		expect(savedTemplateDocumentSchema.safeParse(withColors({ text: '#eeeeee' })).success).toBe(true);
		const invalid: Record<string, string>[] = [{ text: 'red' }, { text: '#fff;}body{display:none' }, { shadow: '#000000' }];
		for (const colors of invalid) {
			expect(savedTemplateDocumentSchema.safeParse(withColors(colors)).success).toBe(false);
			const result = await renderTemplate({ document: withColors(colors) });
			expect(!result.ok && result.error.code).toBe('invalid_document');
		}
	});
});
