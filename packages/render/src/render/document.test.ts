import { describe, expect, test } from 'bun:test';
import { BLANK_TEMPLATE_DOCUMENT, templateDocumentSchema } from './document';

describe('BLANK_TEMPLATE_DOCUMENT', () => {
	test('is a valid document', () => {
		expect(templateDocumentSchema.safeParse(BLANK_TEMPLATE_DOCUMENT).success).toBe(true);
	});
});
