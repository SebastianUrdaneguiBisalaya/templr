import { describe, expect, test } from 'bun:test';
import type { TemplateNode } from '@templr/templates/schemas';
import { parseComponentId, parseCreateComponentInput, parseUpdateComponentInput, toComponent } from './schemas';

const text = (value: string): TemplateNode => ({ text: value, type: 'text' });
const paragraph = (...content: TemplateNode[]): TemplateNode => ({ content, type: 'paragraph' });
const doc = (...content: TemplateNode[]) => ({ content, type: 'doc' as const });
const component: TemplateNode = { attrs: { componentId: '0b6f1c2e-6a3e-4d1a-9f3e-2b1d4c5e6f70' }, type: 'component' };

describe('parseCreateComponentInput', () => {
	test('accepts a name and a template document, trimming the name', () => {
		const parsed = parseCreateComponentInput({ document: doc(paragraph(text('Footer'))), name: '  Footer ' });
		expect(parsed).toEqual({ data: { document: doc(paragraph(text('Footer'))), name: 'Footer' }, ok: true });
	});

	test('rejects a document with a component inside it, at any depth, as invalid_document', () => {
		for (const document of [doc(component), doc({ content: [paragraph(text('Hi')), component], type: 'section' })]) {
			const parsed = parseCreateComponentInput({ document, name: 'Footer' });
			expect(!parsed.ok && parsed.error.code).toBe('invalid_document');
			expect(!parsed.ok && parsed.error.issues).toEqual(['document.content: A component cannot contain another component.']);
		}
	});

	test('rejects a malformed document or an invalid variable key as invalid_document', () => {
		for (const document of [doc(), doc(paragraph({ attrs: { fallback: null, key: '1name' }, type: 'variable' }))]) {
			const parsed = parseCreateComponentInput({ document, name: 'Footer' });
			expect(!parsed.ok && parsed.error.code).toBe('invalid_document');
		}
	});

	test('rejects an empty or too long name as invalid_input', () => {
		for (const name of ['   ', 'x'.repeat(201)]) {
			const parsed = parseCreateComponentInput({ document: doc(paragraph()), name });
			expect(!parsed.ok && parsed.error.code).toBe('invalid_input');
		}
	});
});

describe('parseUpdateComponentInput', () => {
	test('accepts a name, a document or both', () => {
		expect(parseUpdateComponentInput({ name: 'Header' }).ok).toBeTrue();
		expect(parseUpdateComponentInput({ document: doc(paragraph()) }).ok).toBeTrue();
	});

	test('rejects an empty update as invalid_input', () => {
		const parsed = parseUpdateComponentInput({});
		expect(!parsed.ok && parsed.error.code).toBe('invalid_input');
	});

	test('rejects a document with a component inside it as invalid_document', () => {
		const parsed = parseUpdateComponentInput({ document: doc(paragraph(text('Hi')), component) });
		expect(!parsed.ok && parsed.error.code).toBe('invalid_document');
	});
});

describe('parseComponentId', () => {
	test('reports a malformed id as not_found', () => {
		const parsed = parseComponentId('not-a-uuid');
		expect(!parsed.ok && parsed.error.code).toBe('not_found');
	});
});

describe('toComponent', () => {
	test('reports a corrupted stored document as invalid_document', () => {
		const row = { createdAt: new Date(), document: { type: 'nope' }, id: crypto.randomUUID(), name: 'Footer', updatedAt: new Date(), workspaceId: crypto.randomUUID() };
		const component = toComponent(row);
		expect(!component.ok && component.error.code).toBe('invalid_document');
	});
});
