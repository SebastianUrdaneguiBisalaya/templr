import { describe, expect, test } from 'bun:test';
import { decodeCursor } from '@templr/database/pagination';
import { nextVersionNumber, type TemplateVersionRow, templateVersionListQuerySchema, templateVersionNumberSchema, toTemplateVersion, versionCursorSchema } from './schemas';

const document = { content: [{ content: [{ text: 'Hello', type: 'text' }], type: 'paragraph' }], type: 'doc' as const };

const row = (stored: TemplateVersionRow['document']): TemplateVersionRow => ({
	document: stored,
	id: '5a4b3c2d-1e0f-4a9b-8c7d-6e5f4a3b2c1d',
	name: 'Welcome',
	publishedAt: new Date('2026-11-30T00:00:00Z'),
	templateId: '0b6f1c2e-6a3e-4d1a-9f3e-2b1d4c5e6f70',
	version: 3,
	workspaceId: '7c1e2d3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f',
});

const cursorOf = (key: object) => Buffer.from(JSON.stringify(key)).toString('base64url');

describe('nextVersionNumber', () => {
	test('starts at 1 and counts up from the latest version', () => {
		expect(nextVersionNumber(null)).toBe(1);
		expect(nextVersionNumber(1)).toBe(2);
		expect(nextVersionNumber(41)).toBe(42);
	});
});

describe('toTemplateVersion', () => {
	test('returns the version with its validated document', () => {
		const result = toTemplateVersion(row(document));
		expect(result.data?.version).toBe(3);
		expect(result.data?.document).toEqual(document);
	});

	test('rejects a corrupted stored document', () => {
		expect(toTemplateVersion(row({ type: 'doc' })).error?.code).toBe('invalid_document');
	});
});

describe('templateVersionListQuerySchema', () => {
	test('decodes a version cursor', () => {
		const parsed = templateVersionListQuerySchema.parse({ cursor: cursorOf({ version: 3 }), limit: '10' });
		expect(parsed).toEqual({ cursor: { version: 3 }, limit: 10 });
	});

	test('rejects cursors that are not a positive version', () => {
		expect(templateVersionListQuerySchema.safeParse({ cursor: cursorOf({ version: 0 }) }).success).toBeFalse();
		expect(decodeCursor(cursorOf({ at: 'x', id: 'y' }), versionCursorSchema)).toBeNull();
	});
});

describe('templateVersionNumberSchema', () => {
	test('accepts positive whole numbers, also as text from a URL', () => {
		expect(templateVersionNumberSchema.parse('3')).toBe(3);
		expect(templateVersionNumberSchema.parse(1)).toBe(1);
	});

	test('rejects anything else', () => {
		for (const value of ['0', '-1', '1.5', 'abc', '']) expect(templateVersionNumberSchema.safeParse(value).success).toBe(false);
	});
});
