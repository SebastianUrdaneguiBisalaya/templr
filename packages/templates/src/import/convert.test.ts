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
		expect(report).toEqual({ darkModeRules: 1, dropped: 0, htmlBlocks: 1, mediaQueries: 1, outlookComments: 2 });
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
