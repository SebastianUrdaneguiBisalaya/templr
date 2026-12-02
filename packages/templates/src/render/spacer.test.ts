import { describe, expect, test } from 'bun:test';
import { savedTemplateDocumentSchema } from '../manage/schemas';
import { DEFAULT_SPACER_HEIGHT, MAX_SPACER_HEIGHT, MIN_SPACER_HEIGHT, SPACER_NODE_TYPE, type TemplateDocument, type TemplateNode } from './document';
import { renderTemplate } from './render';

const spacer = (height?: number | string): TemplateNode => (height === undefined ? { type: SPACER_NODE_TYPE } : { attrs: { height }, type: SPACER_NODE_TYPE });
const doc = (...content: TemplateNode[]): TemplateDocument => ({ content, type: 'doc' });

async function render(document: TemplateDocument) {
	const result = await renderTemplate({ document });
	if (!result.ok) throw result.error;
	return result.data.html;
}

describe('spacer', () => {
	test('renders empty space of its height', async () => {
		const html = await render(doc(spacer(48)));

		expect(html).toMatch(/<td height="48" style="font-size:1px;height:48px;line-height:48px">(&nbsp;| )<\/td>/);
	});

	test('renders the default height when it has none', async () => {
		expect(await render(doc(spacer()))).toContain(`height:${DEFAULT_SPACER_HEIGHT}px`);
	});

	test('accepts heights in range and rejects others when saving', () => {
		for (const height of [MIN_SPACER_HEIGHT, DEFAULT_SPACER_HEIGHT, MAX_SPACER_HEIGHT]) expect(savedTemplateDocumentSchema.safeParse(doc(spacer(height))).success).toBe(true);
		for (const height of [0, MAX_SPACER_HEIGHT + 1, 12.5, '24']) expect(savedTemplateDocumentSchema.safeParse(doc(spacer(height))).success).toBe(false);
	});

	test('reports an invalid height as invalid_document when rendering', async () => {
		const result = await renderTemplate({ document: doc(spacer(-1)) });

		expect(!result.ok && result.error.code).toBe('invalid_document');
	});
});
