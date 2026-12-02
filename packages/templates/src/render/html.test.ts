import { describe, expect, test } from 'bun:test';
import { savedTemplateDocumentSchema } from '../manage/schemas';
import { HTML_NODE_TYPE, MAX_HTML_BLOCK_BYTES, type TemplateDocument, type TemplateNode } from './document';
import { fillHtmlBlocks, sanitizeHtmlBlock, sanitizeHtmlBlocks } from './html';
import { renderTemplate } from './render';

const htmlBlock = (html: string): TemplateNode => ({ attrs: { html }, type: HTML_NODE_TYPE });
const doc = (...content: TemplateNode[]): TemplateDocument => ({ content, type: 'doc' });

async function render(document: TemplateDocument, values: Readonly<Record<string, string>> = {}) {
	const result = await renderTemplate({ document, values });
	if (!result.ok) throw result.error;
	return result.data.html;
}

describe('sanitizeHtmlBlock', () => {
	test('removes scripts, event handlers and javascript: URLs', () => {
		const html = sanitizeHtmlBlock('<p onclick="steal()">Hi</p><script>steal()</script><a href="javascript:steal()">Link</a><img src="x.png" onerror="steal()">');

		expect(html).not.toContain('script');
		expect(html).not.toContain('steal');
		expect(html).toContain('<p>Hi</p>');
		expect(html).toContain('Link');
		expect(html).toContain('<img src="x.png" />');
	});

	test('removes frames, objects and forms', () => {
		const html = sanitizeHtmlBlock('<iframe src="https://evil.test"></iframe><object data="x"></object><form><input name="card"></form><p>Kept</p>');

		expect(html).not.toMatch(/<(iframe|object|form|input)/);
		expect(html).toContain('<p>Kept</p>');
	});

	test('keeps email HTML: tables, inline styles, <style>, images and links', () => {
		const source =
			'<style>.title { color: #ff0000; }</style><table width="100%" cellpadding="0" bgcolor="#ffffff"><tr><td align="center" style="padding:8px"><a href="https://templr.test" class="title">Shop</a><img src="https://templr.test/a.png" alt="A" width="120"></td></tr></table>';
		const html = sanitizeHtmlBlock(source);

		expect(html).toContain('<style>.title { color: #ff0000; }</style>');
		expect(html).toContain('<table width="100%" cellpadding="0" bgcolor="#ffffff">');
		expect(html).toContain('<td align="center" style="padding:8px">');
		expect(html).toContain('<a href="https://templr.test" class="title">Shop</a>');
		expect(html).toContain('<img src="https://templr.test/a.png" alt="A" width="120" />');
	});

	test('drops the page wrapper of a pasted full document, keeping its content', () => {
		const html = sanitizeHtmlBlock('<html><head><title>Hidden</title><meta charset="utf-8"></head><body><p>Body</p></body></html>');

		expect(html).toBe('<p>Body</p>');
	});
});

describe('Outlook conditional comments', () => {
	test('keeps the conditional comments around Outlook-only HTML', () => {
		const ghostTable = '<!--[if mso]><table><tr><td width="600"><![endif]--><div style="max-width:600px">Hi</div><!--[if mso]></td></tr></table><![endif]-->';

		expect(sanitizeHtmlBlock(ghostTable)).toBe(ghostTable);
	});

	test('keeps Outlook-only markup such as VML buttons', () => {
		const button = '<!--[if gte mso 9]><v:roundrect href="https://templr.test" style="height:40px"><w:anchorlock/></v:roundrect><![endif]-->';

		expect(sanitizeHtmlBlock(button)).toBe(button);
	});

	test('keeps the markers around HTML hidden from Outlook, and sanitizes that HTML', () => {
		expect(sanitizeHtmlBlock('<!--[if !mso]><!--><a href="https://templr.test" onclick="steal()">Web</a><!--<![endif]-->')).toBe(
			'<!--[if !mso]><!--><a href="https://templr.test">Web</a><!--<![endif]-->'
		);
	});

	test('removes conditional comments that would end early in a browser or run code', () => {
		expect(sanitizeHtmlBlock('<!--[if mso]> --><script>steal()</script><!-- <![endif]--><p>Kept</p>')).toBe('<p>Kept</p>');
		expect(sanitizeHtmlBlock('<!--[if mso]><p onclick="steal()">A</p><![endif]-->')).toBe('');
		expect(sanitizeHtmlBlock('<!--[if mso]><a href="javascript:steal()">A</a><![endif]-->')).toBe('');
	});

	test('keeps them only between tags, never inside an attribute or <style>', () => {
		expect(sanitizeHtmlBlock('<p title="<!--[if mso]>x<![endif]-->">A</p>')).toBe('<p title="">A</p>');
		expect(sanitizeHtmlBlock('<style>a { color: red; }<!--[if mso]>x<![endif]--></style>')).toBe('<style>a { color: red; }</style>');
	});

	test('removes other comments', () => {
		expect(sanitizeHtmlBlock('<!-- note --><p>A</p>')).toBe('<p>A</p>');
	});
});

describe('fillHtmlBlocks', () => {
	test('replaces variables with their values escaped, or the fallback of their variable node, or nothing', () => {
		const document = doc(htmlBlock('<p title="{{ quote }}">{{name}}, {{ plan }}{{missing}}</p>'), { attrs: { fallback: 'free', key: 'plan' }, type: 'variable' });

		expect(fillHtmlBlocks(document, { name: '<b>Jane</b>', quote: '"x"' }).content[0]?.attrs?.html).toBe('<p title="&quot;x&quot;">&lt;b&gt;Jane&lt;/b&gt;, free</p>');
	});
});

describe('sanitizeHtmlBlocks', () => {
	test('sanitizes the HTML blocks of a document, nested ones included, and leaves other nodes unchanged', () => {
		const paragraph: TemplateNode = { content: [{ text: '<script>', type: 'text' }], type: 'paragraph' };
		const sanitized = sanitizeHtmlBlocks(doc(paragraph, { content: [htmlBlock('<b>A</b><script>x()</script>')], type: 'container' }));

		expect(sanitized.content[0]).toEqual(paragraph);
		expect(sanitized.content[1]?.content?.[0]?.attrs?.html).toBe('<b>A</b>');
	});
});

describe('HTML block size', () => {
	test('accepts HTML up to the limit and rejects HTML over it', () => {
		expect(savedTemplateDocumentSchema.safeParse(doc(htmlBlock('a'.repeat(MAX_HTML_BLOCK_BYTES)))).success).toBe(true);
		expect(savedTemplateDocumentSchema.safeParse(doc(htmlBlock('a'.repeat(MAX_HTML_BLOCK_BYTES + 1)))).success).toBe(false);
	});

	test('counts bytes, not characters', () => {
		// "é" takes 2 bytes in UTF-8.
		expect(savedTemplateDocumentSchema.safeParse(doc(htmlBlock('é'.repeat(MAX_HTML_BLOCK_BYTES / 2 + 1)))).success).toBe(false);
	});
});

describe('HTML block rendering', () => {
	test('renders the HTML as-is in the email', async () => {
		const html = await render(doc(htmlBlock('<table width="100%"><tr><td style="color:#123456">Custom</td></tr></table>')));

		expect(html).toContain('<table width="100%"><tr><td style="color:#123456">Custom</td></tr></table>');
	});

	test('keeps Outlook conditional comments in the email', async () => {
		expect(await render(doc(htmlBlock('<!--[if mso]><table><tr><td><![endif]-->Hi<!--[if mso]></td></tr></table><![endif]-->')))).toContain(
			'<!--[if mso]><table><tr><td><![endif]-->Hi<!--[if mso]></td></tr></table><![endif]-->'
		);
	});

	test('replaces the variables of the HTML with their values', async () => {
		const html = await render(doc(htmlBlock('<p>Hi {{ name }}</p>')), { name: 'Jane & co' });

		expect(html).toContain('<p>Hi Jane &amp; co</p>');
	});

	test('removes an unsafe URL passed as a value', async () => {
		const html = await render(doc(htmlBlock('<a href="{{url}}">Open</a>')), { url: 'javascript:steal()' });

		expect(html).toContain('<a>Open</a>');
		expect(html).not.toContain('steal');
	});

	test('sanitizes the HTML before rendering', async () => {
		const html = await render(doc(htmlBlock('<p>Safe</p><script>steal()</script>')));

		expect(html).toContain('<p>Safe</p>');
		expect(html).not.toContain('steal');
	});

	test('renders a document with an empty HTML block', async () => {
		await expect(render(doc(htmlBlock('')))).resolves.toContain('<!DOCTYPE');
	});
});
