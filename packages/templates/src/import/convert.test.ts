import { describe, expect, test } from 'bun:test';
import type { TemplateDocument, TemplateNode } from '@templr/render/document';
import { createTemplateExtensions } from '@templr/render/extensions';
import { savedTemplateDocumentSchema } from '@templr/render/saved';
import { getSchema } from '@tiptap/core';
import { renderTemplate } from '../render/render';
import { convertHtmlEmail } from './convert';
import { MAX_IMPORT_HTML_BYTES } from './limits';

function convert(html: string) {
	const result = convertHtmlEmail(html);
	if (!result.ok) throw result.error;
	return result.data;
}

/** Every node of a document, depth first. */
function nodesOf(document: TemplateDocument): TemplateNode[] {
	const walk = (nodes: readonly TemplateNode[]): TemplateNode[] => nodes.flatMap(node => [node, ...walk(node.content ?? [])]);
	return walk(document.content);
}

const typesOf = (document: TemplateDocument) => nodesOf(document).map(node => node.type);

const EMAIL = `<!DOCTYPE html>
<html>
<head>
	<title>Welcome</title>
	<style>
		.title { color: #111111; font-size: 24px; }
		.cta { background-color: #0670db; color: #ffffff; padding: 12px 20px; display: inline-block; }
		@media (max-width: 600px) { .title { font-size: 20px; } }
		@media (prefers-color-scheme: dark) { body { background: #000; } }
	</style>
</head>
<body style="background-color:#f4f4f4">
	<!--[if mso]><table><tr><td><![endif]-->
	<table width="600" align="center" cellpadding="0" cellspacing="0">
		<tr>
			<td>
				<a href="https://example.com"><img src="https://example.com/logo.png" alt="Logo" width="120"></a>
				<h1 class="title">Hello {{ first_name }}</h1>
				<p>Thanks for joining. <strong>Bold</strong> and <a href="https://example.com/docs">a link</a>.<br>New line with {{ bad-key }}.</p>
				<ul><li>One</li><li>Two</li></ul>
				<a class="cta" href="https://example.com/start">Get started</a>
				<hr>
				<dl><dt>Term</dt><dd>Definition</dd></dl>
			</td>
		</tr>
	</table>
	<!--[if mso]></td></tr></table><![endif]-->
	<script>alert(1)</script>
</body>
</html>`;

describe('convertHtmlEmail', () => {
	test('converts a common email into blocks that match the editor schema and can be saved and rendered', async () => {
		const { document } = convert(EMAIL);

		expect(() => getSchema(createTemplateExtensions()).nodeFromJSON(document).check()).not.toThrow();
		expect(savedTemplateDocumentSchema.safeParse(document).success).toBe(true);
		expect((await renderTemplate({ document })).ok).toBe(true);
		expect(typesOf(document)).toEqual(expect.arrayContaining(['table', 'tableRow', 'tableCell', 'image', 'heading', 'paragraph', 'bulletList', 'listItem', 'button', 'horizontalRule']));
	});

	test('inlines the CSS of <style> into the blocks', () => {
		const nodes = nodesOf(convert(EMAIL).document);

		expect(nodes.find(node => node.type === 'heading')?.attrs).toMatchObject({ level: 1, style: expect.stringContaining('font-size:24px') });
		expect(nodes.find(node => node.type === 'button')?.attrs).toMatchObject({ href: 'https://example.com/start', style: expect.stringContaining('background-color:#0670db') });
	});

	test('converts links, marks, line breaks and linked images', () => {
		const nodes = nodesOf(convert(EMAIL).document);

		expect(nodes.find(node => node.type === 'image')?.attrs).toMatchObject({ alt: 'Logo', href: 'https://example.com', src: 'https://example.com/logo.png', width: '120' });
		expect(nodes).toContainEqual({ marks: [{ type: 'bold' }], text: 'Bold', type: 'text' });
		expect(nodes).toContainEqual({ marks: [{ attrs: { href: 'https://example.com/docs', target: '_blank' }, type: 'link' }], text: 'a link', type: 'text' });
		expect(nodes.some(node => node.type === 'hardBreak')).toBe(true);
	});

	test('turns {{ key }} with a valid key into a variable and leaves other placeholders as text', () => {
		const nodes = nodesOf(convert(EMAIL).document);

		expect(nodes).toContainEqual({ attrs: { fallback: null, key: 'first_name' }, type: 'variable' });
		expect(nodes.some(node => node.text?.includes('{{ bad-key }}'))).toBe(true);
	});

	test('keeps content without a matching block in an HTML block and reports what was simplified', () => {
		const { document, report } = convert(EMAIL);

		expect(nodesOf(document).find(node => node.type === 'htmlBlock')?.attrs?.html).toBe('<dl><dt>Term</dt><dd>Definition</dd></dl>');
		expect(report).toEqual({ darkModeRules: 0, dropped: 0, htmlBlocks: 1, mediaQueries: 1, outlookComments: 2 });
	});

	test('removes scripts and unsafe content', () => {
		const html = JSON.stringify(convert('<p onclick="x()">Hi</p><script>alert(1)</script><a href="javascript:alert(1)">Bad</a>').document);

		expect(html).not.toContain('alert');
		expect(html).not.toContain('onclick');
		expect(html).not.toContain('javascript');
	});

	test('wraps loose text in paragraphs and gives an empty email one empty paragraph', () => {
		expect(convert('Just text').document.content).toEqual([{ content: [{ text: 'Just text', type: 'text' }], type: 'paragraph' }]);
		expect(convert('<!-- nothing -->').document.content).toEqual([{ type: 'paragraph' }]);
	});

	test('rejects HTML over the size limit', () => {
		const result = convertHtmlEmail(`<p>${'a'.repeat(MAX_IMPORT_HTML_BYTES)}</p>`);

		expect(!result.ok && result.error.code).toBe('invalid_input');
	});
});

describe('convertHtmlEmail button text', () => {
	test('drops the marks of a button link so the document stays valid', () => {
		const html =
			'<table><tr><td><a href="https://example.com" style="display:inline-block;padding:12px 24px;background-color:#d62351;color:#fff"><span style="letter-spacing:1px">Watch</span></a></td></tr></table>';
		const result = convertHtmlEmail(html);
		expect(result.ok).toBe(true);
		if (!result.ok) return;
		expect(JSON.stringify(result.data.document)).not.toContain('"marks"');
	});
});

describe('convertHtmlEmail styles', () => {
	const globalOf = (document: TemplateDocument) => document.content.find(node => node.type === 'globalContent');

	test('reads the link color from the text links, not the buttons', () => {
		const html =
			'<p><a href="https://a.test" style="color:#d62351">One</a> <a href="https://b.test" style="color:#D62351">Two</a> <a href="https://c.test" style="color:#111111">Three</a></p>' +
			'<table><tr><td><a href="https://d.test" style="display:inline-block;padding:10px 20px;background-color:#000000;color:#ffffff">Go</a></td></tr></table>';
		const result = convertHtmlEmail(html);
		expect(result.ok).toBe(true);
		if (!result.ok) return;
		expect(JSON.stringify(globalOf(result.data.document))).toContain('"value":"#d62351"');
	});

	test('keeps the alignment of the cell that holds a button', () => {
		const html = '<table><tr><td align="left"><a href="https://a.test" style="display:inline-block;padding:10px 20px;background-color:#000000;color:#ffffff">Go</a></td></tr></table>';
		const result = convertHtmlEmail(html);
		expect(result.ok).toBe(true);
		if (!result.ok) return;
		expect(JSON.stringify(result.data.document)).toContain('"alignment":"left"');
	});

	test('reads the dark colors and does not count them as removed', () => {
		const css =
			'@media (prefers-color-scheme: dark){body,body > table > tbody > tr > td{background-color:#0d0b0c !important}body,td,p{color:#f5f0f0 !important}a,a span{color:#e23a63 !important}a.button{background-color:#e23a63 !important}a.button,a.button span{color:#ffffff !important;-webkit-text-fill-color:#ffffff !important}}';
		const result = convertHtmlEmail(`<html><head><style>${css}</style></head><body><p>Hi</p></body></html>`);
		expect(result.ok).toBe(true);
		if (!result.ok) return;
		const data = JSON.stringify(globalOf(result.data.document));
		expect(data).toContain('"background":"#0d0b0c"');
		expect(data).toContain('"text":"#f5f0f0"');
		expect(data).toContain('"link":"#e23a63"');
		expect(data).toContain('"buttonBackground":"#e23a63"');
		expect(data).toContain('"buttonText":"#ffffff"');
		expect(result.data.report.darkModeRules).toBe(0);
	});

	test('counts a dark mode query without readable colors as removed', () => {
		const result = convertHtmlEmail('<html><head><style>@media (prefers-color-scheme: dark){.x{opacity:.5}}</style></head><body><p>Hi</p></body></html>');
		expect(result.ok).toBe(true);
		if (!result.ok) return;
		expect(result.data.report.darkModeRules).toBe(1);
		expect(globalOf(result.data.document)).toBeUndefined();
	});

	test('round trips the styles of a rendered template', async () => {
		const document: TemplateDocument = {
			content: [
				{ attrs: { data: { darkColors: { background: '#0d0b0c', link: '#e23a63' } } }, type: 'globalContent' },
				{ content: [{ marks: [{ attrs: { href: 'https://a.test', target: '_blank' }, type: 'link' }], text: 'Link', type: 'text' }], type: 'paragraph' },
				{ attrs: { alignment: 'left', href: 'https://b.test' }, content: [{ text: 'Go', type: 'text' }], type: 'button' },
			],
			type: 'doc',
		};
		const rendered = await renderTemplate({ document });
		expect(rendered.ok).toBe(true);
		if (!rendered.ok) return;
		const result = convertHtmlEmail(rendered.data.html);
		expect(result.ok).toBe(true);
		if (!result.ok) return;
		const data = JSON.stringify(globalOf(result.data.document));
		expect(data).toContain('"background":"#0d0b0c"');
		expect(data).toContain('"link":"#e23a63"');
		expect(JSON.stringify(result.data.document)).toContain('"alignment":"left"');
		expect(savedTemplateDocumentSchema.safeParse(result.data.document).success).toBe(true);
	});
});
