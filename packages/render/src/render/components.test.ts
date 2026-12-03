import { describe, expect, test } from 'bun:test';
import { inlineComponents, listComponentIds } from './components';
import type { TemplateDocument, TemplateNode } from './document';
import { renderTemplate } from './render';
import { listTemplateVariables } from './variables';

const FOOTER_ID = '0b6f1c2e-6a3e-4d1a-9f3e-2b1d4c5e6f70';
const HEADER_ID = '5a4b3c2d-1e0f-4a9b-8c7d-6e5f4a3b2c1d';
const DELETED_ID = '11111111-2222-4333-8444-555555555555';

const text = (value: string): TemplateNode => ({ text: value, type: 'text' });
const paragraph = (...content: TemplateNode[]): TemplateNode => ({ content, type: 'paragraph' });
const variable = (key: string, fallback: string | null = null): TemplateNode => ({ attrs: { fallback, key }, type: 'variable' });
const component = (componentId: string): TemplateNode => ({ attrs: { componentId }, type: 'component' });
const doc = (...content: TemplateNode[]): TemplateDocument => ({ content, type: 'doc' });

/** A component as the editor stores it: wrapped in the email container. */
const footer = doc({ content: [paragraph(text('Footer of '), variable('company', 'Acme'))], type: 'container' });
const header = doc(paragraph(text('Header')));

async function render(document: TemplateDocument, values: Readonly<Record<string, string>> = {}) {
	const result = await renderTemplate({ document, values });
	if (!result.ok) throw result.error;
	return result.data.html;
}

describe('listComponentIds', () => {
	test('lists every referenced component once, also inside sections', () => {
		const document = doc(component(HEADER_ID), { content: [component(FOOTER_ID), component(HEADER_ID)], type: 'section' });
		expect(listComponentIds(document)).toEqual([HEADER_ID, FOOTER_ID]);
	});
});

describe('inlineComponents', () => {
	test('replaces components with their content, without the email container', () => {
		const document = doc(component(HEADER_ID), paragraph(text('Body')), { content: [component(FOOTER_ID)], type: 'section' });
		const resolved = inlineComponents(
			document,
			new Map([
				[FOOTER_ID, footer],
				[HEADER_ID, header],
			])
		);

		expect(resolved).toEqual(doc(paragraph(text('Header')), paragraph(text('Body')), { content: [paragraph(text('Footer of '), variable('company', 'Acme'))], type: 'section' }));
		expect(listComponentIds(resolved)).toEqual([]);
	});

	test('removes missing components', () => {
		expect(inlineComponents(doc(paragraph(text('Body')), component(DELETED_ID)), new Map())).toEqual(doc(paragraph(text('Body'))));
		expect(inlineComponents(doc(component(DELETED_ID)), new Map())).toEqual(doc({ type: 'paragraph' }));
	});

	test('freezes the content it was given: later changes to a component do not reach it', () => {
		const components = new Map([[HEADER_ID, header]]);
		const published = inlineComponents(doc(component(HEADER_ID)), components);
		components.set(HEADER_ID, doc(paragraph(text('New header'))));

		expect(published).toEqual(doc(paragraph(text('Header'))));
		expect(inlineComponents(doc(component(HEADER_ID)), components)).toEqual(doc(paragraph(text('New header'))));
	});

	test('lists and renders the variables of components like the template ones', async () => {
		const resolved = inlineComponents(doc(paragraph(text('Hi '), variable('name')), component(FOOTER_ID)), new Map([[FOOTER_ID, footer]]));

		expect(listTemplateVariables(resolved)).toEqual([
			{ fallback: null, key: 'name' },
			{ fallback: 'Acme', key: 'company' },
		]);
		const html = await render(resolved, { company: 'Templr', name: 'Jane' });
		expect(html).toContain('Hi <!-- -->Jane');
		expect(html).toContain('Footer of <!-- -->Templr');
	});

	test('renders nothing for a missing component', async () => {
		const html = await render(inlineComponents(doc(paragraph(text('Body')), component(DELETED_ID)), new Map()));
		expect(html).toContain('Body');
	});
});
