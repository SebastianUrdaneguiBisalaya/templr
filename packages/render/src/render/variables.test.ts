import { describe, expect, test } from 'bun:test';
import { HTML_NODE_TYPE, type TemplateDocument, type TemplateNode } from './document';
import { listInvalidVariableKeys, listTemplateVariables, listTemplateVariableUsages, TEMPLATE_VARIABLE_KEY_PATTERN, TEMPLATE_VARIABLE_TEXT_PATTERN, variablesFromText } from './variables';

const variable = (key: string, fallback: string | null = null): TemplateNode => ({ attrs: { fallback, key }, type: 'variable' });
const paragraph = (...content: TemplateNode[]): TemplateNode => ({ content, type: 'paragraph' });
const doc = (...content: TemplateNode[]): TemplateDocument => ({ content, type: 'doc' });
const htmlBlock = (html: string): TemplateNode => ({ attrs: { html }, type: HTML_NODE_TYPE });

describe('listTemplateVariables', () => {
	test('lists nested variables once per key, in document order', () => {
		const document = doc(paragraph(variable('name', 'there')), { content: [paragraph(variable('plan'), variable('name', 'friend'))], type: 'section' });

		expect(listTemplateVariables(document)).toEqual([
			{ fallback: 'there', key: 'name' },
			{ fallback: null, key: 'plan' },
		]);
	});

	test('lists the variables written in HTML blocks, without a fallback', () => {
		const document = doc(htmlBlock('<a href="{{ url }}">{{name}}</a> {{ 2fa }}'), paragraph(variable('plan', 'free')));

		expect(listTemplateVariables(document)).toEqual([
			{ fallback: null, key: 'url' },
			{ fallback: null, key: 'name' },
			{ fallback: 'free', key: 'plan' },
		]);
	});

	test('gives a key used in an HTML block the fallback of its first variable node', () => {
		expect(listTemplateVariables(doc(htmlBlock('{{name}}'), paragraph(variable('name', 'there'), variable('name', 'friend'))))).toEqual([{ fallback: 'there', key: 'name' }]);
	});

	test('leaves out variables without a key', () => {
		expect(listTemplateVariables(doc(paragraph({ attrs: { key: '' }, type: 'variable' }, { type: 'variable' })))).toEqual([]);
	});

	test('returns nothing for a document without variables', () => {
		expect(listTemplateVariables(doc(paragraph({ text: 'Hi', type: 'text' })))).toEqual([]);
	});
});

describe('listTemplateVariableUsages', () => {
	test('counts the uses in HTML blocks', () => {
		expect(listTemplateVariableUsages(doc(htmlBlock('{{name}} {{ name }}'), paragraph(variable('name', 'there'))))).toEqual([{ count: 3, fallback: 'there', key: 'name' }]);
	});

	test('counts every use of each key, nested ones included', () => {
		const document = doc(paragraph(variable('name', 'there'), variable('plan')), { content: [paragraph(variable('name', 'friend'))], type: 'section' });

		expect(listTemplateVariableUsages(document)).toEqual([
			{ count: 2, fallback: 'there', key: 'name' },
			{ count: 1, fallback: null, key: 'plan' },
		]);
	});

	test('returns nothing for a document without variables', () => {
		expect(listTemplateVariableUsages(doc(paragraph({ text: 'Hi', type: 'text' })))).toEqual([]);
	});
});

describe('TEMPLATE_VARIABLE_KEY_PATTERN', () => {
	test('accepts letters, digits and _, starting with a letter or _', () => {
		for (const key of ['name', 'first_name', '_id', 'Plan2']) expect(TEMPLATE_VARIABLE_KEY_PATTERN.test(key)).toBeTrue();
	});

	test('rejects spaces, symbols, a leading digit and empty keys', () => {
		for (const key of ['first name', 'first-name', '2fa', '', ' name', 'name}']) expect(TEMPLATE_VARIABLE_KEY_PATTERN.test(key)).toBeFalse();
	});
});

describe('TEMPLATE_VARIABLE_TEXT_PATTERN', () => {
	const keys = (text: string) => [...text.matchAll(TEMPLATE_VARIABLE_TEXT_PATTERN)].map(match => match[1]);

	test('finds the trimmed key whatever the spaces around it', () => {
		expect(keys('{{name}} {{ name }} {{name }} {{ name}} {{  name\t}}')).toEqual(['name', 'name', 'name', 'name', 'name']);
	});

	test('leaves out invalid keys', () => {
		expect(keys('Hi {{ first name }}, {{}}, {{ 2fa }}, {{ plan }}')).toEqual(['plan']);
	});
});

describe('listInvalidVariableKeys', () => {
	test('lists each invalid key once', () => {
		expect(listInvalidVariableKeys(doc(paragraph(variable('name'), variable('first name'), variable('first name'), variable(''))))).toEqual(['first name', '']);
	});

	test('reports variables without a text key', () => {
		expect(listInvalidVariableKeys(doc(paragraph({ type: 'variable' }, { attrs: { key: 3 }, type: 'variable' })))).toEqual(['null', '3']);
	});

	test('returns nothing when every key is valid', () => {
		expect(listInvalidVariableKeys(doc(paragraph(variable('name'), variable('plan_2'))))).toEqual([]);
	});
});

describe('variablesFromText', () => {
	const text = (value: string, marks?: TemplateNode['marks']): TemplateNode => (marks ? { marks, text: value, type: 'text' } : { text: value, type: 'text' });

	test('turns the variables written as text into variable nodes, keeping the rest of the text', () => {
		expect(variablesFromText([paragraph(text('Your code: {{ verification_code }}. Bye'))])).toEqual([paragraph(text('Your code: '), variable('verification_code'), text('. Bye'))]);
	});

	test('keeps the marks of the text on the text and on the variable, in nested nodes', () => {
		const bold = [{ type: 'bold' }];
		const nested: TemplateNode = { content: [paragraph(text('{{name}}', bold))], type: 'section' };

		expect(variablesFromText([nested])).toEqual([{ content: [paragraph({ attrs: { fallback: null, key: 'name' }, marks: bold, type: 'variable' })], type: 'section' }]);
	});

	test('leaves brand variables, code and text without variables as they are', () => {
		const nodes = [paragraph(text('{{brand_privacy_url}}'), text('{{code}}', [{ type: 'code' }]), text('Hello'), text('{{ not valid }}'))];

		expect(variablesFromText(nodes)).toEqual(nodes);
	});
});
