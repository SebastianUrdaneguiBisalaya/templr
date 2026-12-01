import { describe, expect, test } from 'bun:test';
import type { TemplateDocument, TemplateNode } from './document';
import { listTemplateVariables } from './variables';

const variable = (key: string, fallback: string | null = null): TemplateNode => ({ attrs: { fallback, key }, type: 'variable' });
const paragraph = (...content: TemplateNode[]): TemplateNode => ({ content, type: 'paragraph' });
const doc = (...content: TemplateNode[]): TemplateDocument => ({ content, type: 'doc' });

describe('listTemplateVariables', () => {
	test('lists nested variables once per key, in document order', () => {
		const document = doc(paragraph(variable('name', 'there')), { content: [paragraph(variable('plan'), variable('name', 'friend'))], type: 'section' });

		expect(listTemplateVariables(document)).toEqual([
			{ fallback: 'there', key: 'name' },
			{ fallback: null, key: 'plan' },
		]);
	});

	test('leaves out variables without a key', () => {
		expect(listTemplateVariables(doc(paragraph({ attrs: { key: '' }, type: 'variable' }, { type: 'variable' })))).toEqual([]);
	});

	test('returns nothing for a document without variables', () => {
		expect(listTemplateVariables(doc(paragraph({ text: 'Hi', type: 'text' })))).toEqual([]);
	});
});
