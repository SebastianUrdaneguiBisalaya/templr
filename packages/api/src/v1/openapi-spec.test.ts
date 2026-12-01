import { describe, expect, test } from 'bun:test';
import { Validator } from '@seriousme/openapi-schema-validator';
import { buildOpenApiDocument } from './openapi';

describe('OpenAPI document against the specification', () => {
	test('is a valid OpenAPI 3.1 document', async () => {
		const validator = new Validator();
		// The validator reads the document as plain JSON, as clients do.
		const result = await validator.validate(JSON.parse(JSON.stringify(buildOpenApiDocument())));

		expect(validator.version).toBe('3.1');
		expect(result.errors ?? []).toEqual([]);
		expect(result.valid).toBe(true);
	});

	test('catches a document that breaks the specification', async () => {
		const document = JSON.parse(JSON.stringify(buildOpenApiDocument()));
		// Every response needs a description; drop one.
		delete document.paths['/api/v1/assets'].get.responses['200'].description;

		const result = await new Validator().validate(document);

		expect(result.valid).toBe(false);
	});
});
