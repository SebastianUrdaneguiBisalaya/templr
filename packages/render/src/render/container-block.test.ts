import { describe, expect, test } from 'bun:test';
import { CONTAINER_BLOCK_NODE_TYPE, DEFAULT_CONTAINER_BLOCK_WIDTH, type TemplateDocument, type TemplateNode } from './document';
import { validateTemplateDocument } from './model';
import { renderTemplate } from './render';

const box = (style?: string): TemplateNode => ({
	...(style === undefined ? {} : { attrs: { style } }),
	content: [{ content: [{ text: 'Inside the box', type: 'text' }], type: 'paragraph' }],
	type: CONTAINER_BLOCK_NODE_TYPE,
});
const doc = (...content: TemplateNode[]): TemplateDocument => ({ content, type: 'doc' });

async function render(document: TemplateDocument) {
	const result = await renderTemplate({ document });
	if (!result.ok) throw result.error;
	return result.data.html;
}

describe('container block', () => {
	test('renders its blocks in a box with the default maximum width', async () => {
		const html = await render(doc(box()));

		expect(html).toContain(`max-width:${DEFAULT_CONTAINER_BLOCK_WIDTH}`);
		expect(html).toContain('Inside the box');
	});

	test('uses its style width as the maximum width', async () => {
		const html = await render(doc(box('width:320px;background-color:#ff0000')));

		expect(html).toContain('max-width:320px');
		expect(html).toContain('background-color:#ff0000');
		expect(html).not.toMatch(/[";]width:320px/);
	});

	test('is a valid block of a document', () => {
		expect(validateTemplateDocument({ content: [{ content: [{ type: 'paragraph' }], type: CONTAINER_BLOCK_NODE_TYPE }], type: 'doc' }).ok).toBe(true);
	});
});
