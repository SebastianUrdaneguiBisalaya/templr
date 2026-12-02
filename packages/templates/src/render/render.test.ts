import { describe, expect, test } from 'bun:test';
import type { TemplateNode } from './document';
import { type RenderTemplateInput, renderTemplate } from './render';

type DocumentInput = RenderTemplateInput['document'];

const text = (value: string): TemplateNode => ({ text: value, type: 'text' });
const paragraph = (...content: TemplateNode[]): TemplateNode => ({ content, type: 'paragraph' });
const variable = (key: string, fallback: string | null = null): TemplateNode => ({ attrs: { fallback, key }, type: 'variable' });
const doc = (...content: TemplateNode[]): DocumentInput => ({ content, type: 'doc' });

async function render(document: DocumentInput, values?: Record<string, string>) {
	const result = await renderTemplate({ document, values });
	if (!result.ok) throw result.error;
	return result.data;
}

describe('renderTemplate', () => {
	test('applies the editor theme to the rendered html', async () => {
		const { html } = await render(doc(paragraph(text('Hi'))));

		expect(html).toContain('line-height:155%');
		expect(html).toContain('padding-top:0.5em');
	});

	test('renders headings and paragraphs to email html and plain text', async () => {
		const { html, text: plain } = await render(doc({ attrs: { level: 1 }, content: [text('Welcome')], type: 'heading' }, paragraph(text('Thanks for joining.'))));

		expect(html).toStartWith('<!DOCTYPE html');
		expect(html).toContain('<h1');
		expect(html).toContain('Thanks for joining.');
		expect(plain).toContain('Thanks for joining.');
	});

	test('renders sections, columns, buttons, images and dividers', async () => {
		const { html } = await render(
			doc(
				{ content: [paragraph(text('Inside a section'))], type: 'section' },
				{
					content: [
						{ content: [{ attrs: { alt: 'Logo', href: 'https://example.com', src: 'https://example.com/logo.png', width: '120' }, type: 'image' }], type: 'columnsColumn' },
						{ content: [{ attrs: { href: 'https://example.com/start' }, content: [text('Get started')], type: 'button' }], type: 'columnsColumn' },
					],
					type: 'twoColumns',
				},
				{ type: 'horizontalRule' }
			)
		);

		expect(html).toContain('Inside a section');
		expect(html.match(/data-id="__react-email-column"/g)?.length).toBeGreaterThanOrEqual(2);
		expect(html).toMatch(/<a [^>]*href="https:\/\/example.com"[^>]*><img [^>]*alt="Logo"/);
		expect(html).toContain('src="https://example.com/logo.png"');
		expect(html).toContain('width="120"');
		expect(html).toMatch(/<a [^>]*class="button"[^>]*href="https:\/\/example.com\/start"/);
		expect(html).toContain('Get started');
		expect(html).toContain('<hr');
	});

	describe('variables', () => {
		const document = doc(paragraph(text('Hi '), variable('name', 'friend'), text('! Code: '), variable('code')));

		test('renders the given values', async () => {
			const { html, text: plain } = await render(document, { code: '1234', name: 'Jane' });
			expect(html).toContain('Jane');
			expect(plain).toContain('Hi Jane! Code: 1234');
		});

		test('falls back when a value is missing, and renders nothing without a fallback', async () => {
			const { text: plain } = await render(document);
			expect(plain).toContain('Hi friend! Code:');
			expect(plain).not.toContain('{{');
		});

		test('escapes html in values', async () => {
			const { html } = await render(document, { code: '<script>alert(1)</script>', name: 'Jane' });
			expect(html).not.toContain('<script>');
			expect(html).toContain('&lt;script&gt;');
		});

		test('keeps the formatting of a variable around its value', async () => {
			const styled: TemplateNode = { ...variable('name'), marks: [{ type: 'bold' }, { type: 'underline' }, { attrs: { href: 'https://example.com' }, type: 'link' }] };
			const { html } = await render(doc(paragraph(text('Hi '), styled)), { name: 'Jane' });
			const value = html.indexOf('Jane');
			for (const tag of ['<strong', '<u', '<a']) {
				const open = html.lastIndexOf(tag, value);
				expect(open).toBeGreaterThan(-1);
				expect(html.indexOf(`</${tag.slice(1)}>`, open)).toBeGreaterThan(value);
			}
			expect(html).toContain('href="https://example.com"');
		});

		test('ignores inherited object keys', async () => {
			const { text: plain } = await render(doc(paragraph(text('['), variable('constructor', 'none'), text(']'))));
			expect(plain).toContain('[none]');
		});
	});

	describe('invalid values', () => {
		const document = doc(paragraph(variable('name', 'friend')));

		test('rejects values that are not text', async () => {
			// Simulates a JSON request body, which the type system cannot rule out.
			const values: Record<string, string> = JSON.parse('{"name":42}');
			const result = await renderTemplate({ document, values });
			expect(result.error?.code).toBe('invalid_input');
			expect(result.error?.issues.some(issue => issue.startsWith('name'))).toBeTrue();
		});

		test('rejects empty keys', async () => {
			const result = await renderTemplate({ document, values: { '': 'Jane' } });
			expect(result.error?.code).toBe('invalid_input');
		});
	});

	describe('invalid documents', () => {
		const cases: ReadonlyArray<readonly [string, DocumentInput]> = [
			['an empty document', doc()],
			['an unknown node type', doc({ type: 'unknownNode' })],
			['children not allowed by the schema', doc({ content: [{ content: [paragraph(text('Only one'))], type: 'columnsColumn' }], type: 'twoColumns' })],
			['a variable without a key', doc(paragraph(variable('')))],
			['image attributes of the wrong type', doc({ attrs: { src: 42 }, type: 'image' })],
		];

		for (const [name, document] of cases) {
			test(`rejects ${name}`, async () => {
				const result = await renderTemplate({ document });
				expect(result.ok).toBe(false);
				expect(result.error?.code).toBe('invalid_document');
				expect(result.error?.issues.length).toBeGreaterThan(0);
			});
		}

		test('rejects a root that is not a doc', async () => {
			// Simulates malformed JSON read from the database, which the type system cannot rule out.
			const malformed: DocumentInput = JSON.parse('{"type":"paragraph","content":[]}');
			const result = await renderTemplate({ document: malformed });
			expect(result.error?.code).toBe('invalid_document');
		});
	});
});
