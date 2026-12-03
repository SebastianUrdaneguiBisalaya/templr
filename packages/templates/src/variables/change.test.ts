import { describe, expect, test } from 'bun:test';
import { HTML_NODE_TYPE, type TemplateDocument, type TemplateNode } from '@templr/render/document';
import { listTemplateVariableUsages } from '@templr/render/variables';
import { changeTemplateVariable } from './change';

const variable = (key: string, fallback: string | null = null): TemplateNode => ({ attrs: { fallback, key }, type: 'variable' });
const paragraph = (...content: TemplateNode[]): TemplateNode => ({ content, type: 'paragraph' });
const doc = (...content: TemplateNode[]): TemplateDocument => ({ content, type: 'doc' });

/** `name` is used twice, once nested in a section and with another fallback; `plan` once. */
const document = doc(paragraph({ text: 'Hi ', type: 'text' }, variable('name', 'there'), variable('plan')), { content: [paragraph(variable('name', 'friend'))], type: 'section' });

describe('changeTemplateVariable', () => {
	test('renames every occurrence, nested ones included, and keeps their fallbacks', () => {
		const changed = changeTemplateVariable(document, 'name', { key: 'first_name' });

		expect(changed.ok && changed.data.variable).toEqual({ fallback: 'there', key: 'first_name' });
		expect(changed.ok && changed.data.document).toEqual(
			doc(paragraph({ text: 'Hi ', type: 'text' }, variable('first_name', 'there'), variable('plan')), { content: [paragraph(variable('first_name', 'friend'))], type: 'section' })
		);
	});

	test('renames the variables written in HTML blocks, and leaves other keys as written', () => {
		const html = (value: string): TemplateNode => ({ attrs: { html: value }, type: HTML_NODE_TYPE });
		const changed = changeTemplateVariable(doc(html('<a href="{{ name }}">{{name}} {{ plan }}</a>')), 'name', { key: 'first_name' });

		expect(changed.ok && changed.data.document).toEqual(doc(html('<a href="{{first_name}}">{{first_name}} {{ plan }}</a>')));
	});

	test('sets the fallback of every occurrence', () => {
		const changed = changeTemplateVariable(document, 'name', { fallback: 'pal' });

		expect(changed.ok && changed.data.variable).toEqual({ fallback: 'pal', key: 'name' });
		expect(changed.ok && listTemplateVariableUsages(changed.data.document)).toEqual([
			{ count: 2, fallback: 'pal', key: 'name' },
			{ count: 1, fallback: null, key: 'plan' },
		]);
	});

	test('removes the fallback with null', () => {
		const changed = changeTemplateVariable(document, 'name', { fallback: null });
		expect(changed.ok && listTemplateVariableUsages(changed.data.document)[0]).toEqual({ count: 2, fallback: null, key: 'name' });
	});

	test('renames and sets the fallback at once', () => {
		const changed = changeTemplateVariable(document, 'plan', { fallback: 'free', key: 'tier' });
		expect(changed.ok && listTemplateVariableUsages(changed.data.document)).toEqual([
			{ count: 2, fallback: 'there', key: 'name' },
			{ count: 1, fallback: 'free', key: 'tier' },
		]);
	});

	test('keeps other attributes of the variable nodes', () => {
		const styled = doc(paragraph({ attrs: { fallback: null, key: 'name', style: 'bold' }, type: 'variable' }));
		const changed = changeTemplateVariable(styled, 'name', { key: 'first_name' });
		expect(changed.ok && changed.data.document.content[0]?.content?.[0]?.attrs).toEqual({ fallback: null, key: 'first_name', style: 'bold' });
	});

	test('allows renaming a variable to its own key', () => {
		expect(changeTemplateVariable(document, 'name', { key: 'name' }).ok).toBe(true);
	});

	test('does not change the given document', () => {
		const before = structuredClone(document);
		changeTemplateVariable(document, 'name', { fallback: 'pal', key: 'first_name' });
		expect(document).toEqual(before);
	});

	test('returns not_found when no variable has the key', () => {
		const changed = changeTemplateVariable(document, 'missing', { key: 'other' });
		expect(!changed.ok && changed.error.code).toBe('not_found');
	});

	test('returns invalid_input for a key that breaks the key rule, or an empty change', () => {
		for (const change of [{ key: '1name' }, { key: 'first name' }, { key: '' }, {}]) {
			const changed = changeTemplateVariable(document, 'name', change);
			expect(!changed.ok && changed.error.code).toBe('invalid_input');
		}
	});

	test('returns conflict when another variable already has the new key', () => {
		const changed = changeTemplateVariable(document, 'name', { key: 'plan' });
		expect(!changed.ok && changed.error.code).toBe('conflict');
	});
});
