import { describe, expect, test } from 'bun:test';
import { MAX_TEMPLATE_NAME_LENGTH, parseCreateInput, parseTemplateId, parseUpdateInput, type TemplateRow, toTemplate } from './schemas';

const document = { content: [{ content: [{ text: 'Hello', type: 'text' }], type: 'paragraph' }], type: 'doc' as const };

const row = (stored: TemplateRow['document']): TemplateRow => ({
	brandKitId: null,
	createdAt: new Date('2026-11-30T00:00:00Z'),
	document: stored,
	id: '0b6f1c2e-6a3e-4d1a-9f3e-2b1d4c5e6f70',
	name: 'Welcome',
	updatedAt: new Date('2026-11-30T00:00:00Z'),
	workspaceId: '7c1e2d3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f',
});

describe('parseCreateInput and parseUpdateInput', () => {
	test('accepts a valid create input and trims the name', () => {
		const result = parseCreateInput({ document, name: '  Welcome  ' });
		expect(result.ok).toBeTrue();
		expect(result.data?.name).toBe('Welcome');
	});

	test('rejects documents with invalid variable keys as invalid_document', () => {
		const withVariable = (key: string) => ({ content: [{ content: [{ attrs: { fallback: null, key }, type: 'variable' }], type: 'paragraph' }], type: 'doc' as const });
		expect(parseCreateInput({ document: withVariable('first name'), name: 'Welcome' }).error?.code).toBe('invalid_document');
		expect(parseUpdateInput({ document: withVariable('2fa') }).error?.code).toBe('invalid_document');
		expect(parseUpdateInput({ document: withVariable('first_name') }).ok).toBeTrue();
	});

	test('reports an invalid document as invalid_document', () => {
		const result = parseCreateInput({ document: { content: [], type: 'doc' }, name: 'Welcome' });
		expect(result.error?.code).toBe('invalid_document');
		expect(result.error?.issues.some(issue => issue.startsWith('document.content'))).toBeTrue();
	});

	test('rejects a document whose root is not doc', () => {
		// The cast simulates a client sending a root the input type does not allow.
		const result = parseCreateInput({ document: { ...document, type: 'paragraph' as 'doc' }, name: 'Welcome' });
		expect(result.error?.code).toBe('invalid_document');
	});

	test('reports an empty or too long name as invalid_input', () => {
		expect(parseCreateInput({ document, name: '   ' }).error?.code).toBe('invalid_input');
		expect(parseCreateInput({ document, name: 'a'.repeat(MAX_TEMPLATE_NAME_LENGTH + 1) }).error?.code).toBe('invalid_input');
	});

	test('accepts an update of only the name or only the document', () => {
		expect(parseUpdateInput({ name: 'Renamed' }).ok).toBeTrue();
		expect(parseUpdateInput({ document }).ok).toBeTrue();
	});

	test('rejects an empty update', () => {
		expect(parseUpdateInput({}).error?.code).toBe('invalid_input');
	});
});

describe('toTemplate', () => {
	test('returns the template with its validated document', () => {
		const result = toTemplate(row(document));
		expect(result.ok).toBeTrue();
		expect(result.data?.document).toEqual(document);
	});

	test('rejects a corrupted stored document', () => {
		expect(toTemplate(row({ type: 'doc' })).error?.code).toBe('invalid_document');
		expect(toTemplate(row('not a document')).error?.code).toBe('invalid_document');
	});
});

describe('parseTemplateId', () => {
	test('accepts a uuid', () => {
		expect(parseTemplateId('0b6f1c2e-6a3e-4d1a-9f3e-2b1d4c5e6f70').ok).toBeTrue();
	});

	test('reports a malformed id as not_found', () => {
		expect(parseTemplateId('42').error?.code).toBe('not_found');
	});
});
