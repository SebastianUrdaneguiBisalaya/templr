import { describe, expect, test } from 'bun:test';
import { MAX_TEMPLATE_SEARCH_LENGTH, namePattern, templateBrowseQuerySchema } from './schemas';

describe('templateBrowseQuerySchema', () => {
	test('trims the search text and treats an empty one as no search', () => {
		expect(templateBrowseQuerySchema.parse({ q: '  welcome ' }).q).toBe('welcome');
		expect(templateBrowseQuerySchema.parse({ q: '   ' }).q).toBeUndefined();
		expect(templateBrowseQuerySchema.parse({}).q).toBeUndefined();
	});

	test('bounds the search text', () => {
		expect(templateBrowseQuerySchema.safeParse({ q: 'a'.repeat(MAX_TEMPLATE_SEARCH_LENGTH + 1) }).success).toBe(false);
	});
});

describe('namePattern', () => {
	test('matches the text anywhere in the name', () => {
		expect(namePattern('welcome')).toBe('%welcome%');
	});

	test('escapes the LIKE wildcards so they match literally', () => {
		expect(namePattern('50%_off\\')).toBe('%50\\%\\_off\\\\%');
	});
});
