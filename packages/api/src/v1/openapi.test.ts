import { describe, expect, test } from 'bun:test';
import { buildOpenApiDocument, OPERATIONS } from './openapi';
import { V1_ROUTES } from './routes';

/** `<method> <path>` of every handler in {@link V1_ROUTES}, e.g. `get /api/v1/templates/{id}`; `OPTIONS` preflights are left out. */
function implementedOperations(): string[] {
	return Object.entries(V1_ROUTES).flatMap(([pattern, handlers]) => {
		const path = pattern.replace(/\[(.+?)\]/g, '{$1}');
		return Object.keys(handlers)
			.filter(method => method !== 'OPTIONS')
			.map(method => `${method.toLowerCase()} ${path}`);
	});
}

const documented = OPERATIONS.map(spec => `${spec.method} ${spec.path}`);
const document = buildOpenApiDocument();

describe('OpenAPI document', () => {
	test('documents every /api/v1 route and nothing else', () => {
		expect([...documented].sort()).toEqual(implementedOperations().sort());
	});

	test('is an OpenAPI 3.1 document with unique operation ids', () => {
		expect(document.openapi).toBe('3.1.0');
		const ids = OPERATIONS.map(spec => spec.operationId);
		expect(new Set(ids).size).toBe(ids.length);
	});

	test('requires the API key everywhere except on the document itself', () => {
		expect(document.security).toEqual([{ ApiKeyHeader: [] }, { BearerAuth: [] }]);
		expect(document.components.securitySchemes.ApiKeyHeader).toMatchObject({ in: 'header', name: 'x-api-key', type: 'apiKey' });
		for (const [path, operations] of Object.entries(document.paths)) {
			for (const operation of Object.values(operations)) {
				if (path === '/api/v1/openapi.json') expect(operation.security).toEqual([]);
				else {
					expect(operation.security).toBeUndefined();
					expect(Object.keys(operation.responses)).toEqual(expect.arrayContaining(['401', '403', '429', '500']));
				}
			}
		}
	});

	test('describes errors with the shared Error schema', () => {
		const render = document.paths['/api/v1/templates/{id}/render']?.post;
		expect(render?.responses['413']).toEqual({ content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } }, description: expect.any(String) });
		expect(document.components.schemas.Error).toBeDefined();
	});

	test('generates request schemas from the route schemas', () => {
		const upload = document.paths['/api/v1/assets']?.post;
		expect(upload?.requestBody?.content['application/json'].schema).toMatchObject({
			properties: {
				contentType: { enum: ['image/gif', 'image/jpeg', 'image/png', 'image/webp'] },
				name: { maxLength: 255, minLength: 1, type: 'string' },
				sizeBytes: { maximum: 5 * 1024 * 1024, type: 'integer' },
			},
			required: ['contentType', 'sizeBytes'],
		});
		const list = document.paths['/api/v1/templates']?.get;
		expect(list?.parameters.map(parameter => parameter.name)).toEqual(['cursor', 'limit', 'order', 'draft']);
		expect(list?.parameters.find(parameter => parameter.name === 'order')).toMatchObject({ required: false, schema: { default: 'desc', enum: ['desc', 'asc'] } });
	});

	test('only references schemas that exist', () => {
		const references = [...JSON.stringify(document).matchAll(/"\$ref":"#\/components\/schemas\/([^"]+)"/g)].map(([, name = '']) => name);
		expect(references.length).toBeGreaterThan(0);
		for (const name of references) expect(document.components.schemas[name]).toBeDefined();
	});
});
