/**
 * Checks the SDK against the OpenAPI document of the REST API v1.
 *
 * For every operation of the document, the SDK must send the documented
 * method, path, query parameters and body, and must accept the documented
 * response. `openapi.json` is a copy of the document; refresh it with
 * `make sdk-typescript-spec`.
 */

import { describe, expect, test } from 'bun:test';
import { Ajv2020 } from 'ajv/dist/2020.js';
import addFormatsModule from 'ajv-formats';
import type { Templr } from '../src/client.js';
import type { JsonValue } from '../src/schemas.js';
import { API_KEY, clientWith, json, only } from './mock-fetch.js';
import spec from './openapi.json' with { type: 'json' };
import * as payloads from './payloads.js';

// ajv-formats is CommonJS: under NodeNext its default import is `module.exports`, whose `default` is the plugin.
const addFormats = addFormatsModule.default;

const ajv = new Ajv2020({ allErrors: true, strict: false });
addFormats(ajv);
ajv.addSchema(spec, 'openapi');

function escapePointer(token: string): string {
	return token.replaceAll('~', '~0').replaceAll('/', '~1');
}

/** Validates data against the schema at a JSON pointer of the document; returns the errors. */
function validate(pointer: string, data: JsonValue): string {
	const valid = ajv.validate({ $ref: `openapi#${pointer}` }, data);
	return valid ? '' : ajv.errorsText(ajv.errors);
}

interface DocumentedOperation {
	readonly method: string;
	readonly operation: {
		readonly parameters?: readonly { readonly in: string; readonly name: string }[];
		readonly requestBody?: object;
		readonly responses: Readonly<Record<string, object>>;
	};
	readonly path: string;
}

/** Every operation of the document by id. */
const documented = new Map<string, DocumentedOperation>();
for (const [path, item] of Object.entries(spec.paths)) {
	for (const [method, operation] of Object.entries(item)) documented.set(operation.operationId, { method, operation, path });
}

interface Operation {
	readonly call: (client: Templr) => Promise<object>;
	readonly name: string;
	readonly operationId: string;
	readonly response: JsonValue;
	readonly status?: number;
}

const OPERATIONS: readonly Operation[] = [
	{
		call: c => c.templates.create({ document: payloads.WRITTEN_DOCUMENT, name: 'Welcome' }),
		name: 'templates.create',
		operationId: 'createTemplate',
		response: payloads.SAVED_TEMPLATE,
		status: 201,
	},
	{
		call: c => c.templates.create({ brandKitId: null, document: payloads.WRITTEN_DOCUMENT, name: 'Welcome' }),
		name: 'templates.create (brand kit)',
		operationId: 'createTemplate',
		response: payloads.SAVED_TEMPLATE,
		status: 201,
	},
	{
		call: c => c.templates.update(payloads.TEMPLATE_ID, { document: payloads.WRITTEN_DOCUMENT, name: 'Welcome' }),
		name: 'templates.update',
		operationId: 'updateTemplate',
		response: payloads.SAVED_TEMPLATE,
	},
	{
		call: c => c.templates.update(payloads.TEMPLATE_ID, { brandKitId: null }),
		name: 'templates.update (brand kit)',
		operationId: 'updateTemplate',
		response: payloads.SAVED_TEMPLATE,
	},
	{ call: c => c.templates.list({ cursor: 'abc', limit: 5 }), name: 'templates.list', operationId: 'listTemplates', response: payloads.TEMPLATE_VERSION_SUMMARY_PAGE },
	{ call: c => c.templates.listDrafts({ limit: 5 }), name: 'templates.listDrafts', operationId: 'listTemplates', response: payloads.TEMPLATE_SUMMARY_PAGE },
	{ call: c => c.templates.get(payloads.TEMPLATE_ID), name: 'templates.get', operationId: 'getTemplate', response: payloads.TEMPLATE_VERSION },
	{ call: c => c.templates.getDraft(payloads.TEMPLATE_ID), name: 'templates.getDraft', operationId: 'getTemplate', response: payloads.TEMPLATE },
	{
		call: c => c.templates.render(payloads.TEMPLATE_ID, { values: { name: 'Ada' } }),
		name: 'templates.render',
		operationId: 'renderTemplate',
		response: payloads.RENDERED_TEMPLATE,
	},
	{
		call: c => c.templates.render(payloads.TEMPLATE_ID, { draft: true }),
		name: 'templates.render (draft)',
		operationId: 'renderTemplate',
		response: payloads.RENDERED_TEMPLATE,
	},
	{
		call: c => c.templates.listVariables(payloads.TEMPLATE_ID),
		name: 'templates.listVariables',
		operationId: 'listTemplateVariables',
		response: payloads.TEMPLATE_VARIABLE_LIST,
	},
	{
		call: c => c.templates.listVariables(payloads.TEMPLATE_ID, { draft: true }),
		name: 'templates.listVariables (draft)',
		operationId: 'listTemplateVariables',
		response: payloads.TEMPLATE_VARIABLE_LIST,
	},
	{
		call: c => c.templates.updateVariable(payloads.TEMPLATE_ID, 'name', { fallback: null, key: 'first_name' }),
		name: 'templates.updateVariable',
		operationId: 'updateTemplateVariable',
		response: payloads.TEMPLATE_VARIABLE,
	},
	{
		call: c => c.templates.updateVariable(payloads.TEMPLATE_ID, 'name', { fallback: 'friend' }),
		name: 'templates.updateVariable (fallback)',
		operationId: 'updateTemplateVariable',
		response: payloads.TEMPLATE_VARIABLE,
	},
	{ call: c => c.assets.list({ cursor: 'abc', limit: 10 }), name: 'assets.list', operationId: 'listAssets', response: payloads.ASSET_PAGE },
	{
		call: c => c.assets.list({ folder: payloads.ASSET_FOLDER_ID, search: 'logo' }),
		name: 'assets.list (folder and search)',
		operationId: 'listAssets',
		response: payloads.ASSET_PAGE,
	},
	{ call: c => c.assets.list({ folder: 'root' }), name: 'assets.list (root)', operationId: 'listAssets', response: payloads.ASSET_PAGE },
	{
		call: c => c.assets.importFromUrl('https://images.example.com/logo.png', { description: 'Company logo', folderId: payloads.ASSET_FOLDER_ID, name: 'logo.png' }),
		name: 'assets.importFromUrl',
		operationId: 'importAsset',
		response: payloads.ASSET,
		status: 201,
	},
	{
		call: c => c.assets.update(payloads.ASSET_ID, { description: 'Company logo', folderId: payloads.ASSET_FOLDER_ID }),
		name: 'assets.update',
		operationId: 'updateAsset',
		response: payloads.ASSET,
	},
	{ call: c => c.assets.update(payloads.ASSET_ID, { description: null, folderId: null }), name: 'assets.update (clear)', operationId: 'updateAsset', response: payloads.ASSET },
	{ call: c => c.assetFolders.list(), name: 'assetFolders.list', operationId: 'listAssetFolders', response: payloads.ASSET_FOLDER_LIST },
	{
		call: c => c.assets.createUpload({ contentType: 'image/png', sizeBytes: 2048 }),
		name: 'assets.createUpload',
		operationId: 'createAssetUpload',
		response: payloads.ASSET_UPLOAD,
		status: 201,
	},
	{ call: c => c.assets.confirm(payloads.ASSET_ID), name: 'assets.confirm', operationId: 'confirmAssetUpload', response: payloads.ASSET },
	{ call: c => c.assets.delete(payloads.ASSET_ID), name: 'assets.delete', operationId: 'deleteAsset', response: payloads.DELETED },
	{ call: c => c.auditEvents.list({ cursor: 'abc', limit: 10 }), name: 'auditEvents.list', operationId: 'listAuditEvents', response: payloads.AUDIT_EVENT_PAGE },
	{ call: c => c.payments.list({ cursor: 'abc', limit: 10 }), name: 'payments.list', operationId: 'listPayments', response: payloads.PAYMENT_PAGE },
	{ call: c => c.getOpenApiDocument(), name: 'getOpenApiDocument', operationId: 'getOpenApiDocument', response: { openapi: '3.1.0' } },
];

test('every documented operation is covered', () => {
	expect(new Set(OPERATIONS.map(operation => operation.operationId))).toEqual(new Set(documented.keys()));
});

test('the validator rejects data that breaks the document', () => {
	expect(validate('/components/schemas/Asset', { ...payloads.ASSET, sizeBytes: 'big' })).not.toBe('');
	expect(validate('/components/schemas/Asset', { ...payloads.ASSET, id: 'not-a-uuid' })).not.toBe('');
});

describe('samples match the document', () => {
	for (const [component, sample] of Object.entries(payloads.SAMPLES)) {
		test(component, () => {
			expect(validate(`/components/schemas/${component}`, sample)).toBe('');
		});
	}
});

describe('requests and responses match the document', () => {
	for (const operation of OPERATIONS) {
		test(operation.name, async () => {
			const entry = documented.get(operation.operationId);
			if (!entry) throw new Error(`${operation.operationId} is not documented`);
			const status = operation.status ?? 200;
			const { client, requests } = clientWith(json(status, operation.response));

			await operation.call(client);
			const request = only(requests);

			// Method and path
			expect(request.method).toBe(entry.method.toUpperCase());
			const pattern = new RegExp(`^${entry.path.replace(/\{[^}]+\}/g, '[^/]+')}$`);
			expect(request.url.pathname).toMatch(pattern);

			// Query parameters
			const documentedQuery = new Set((entry.operation.parameters ?? []).filter(parameter => parameter.in === 'query').map(parameter => parameter.name));
			for (const name of request.url.searchParams.keys()) expect(documentedQuery).toContain(name);

			// Body
			const prefix = `/paths/${escapePointer(entry.path)}/${entry.method}`;
			if (request.body !== null) {
				expect(entry.operation.requestBody).toBeDefined();
				expect(validate(`${prefix}/requestBody/content/application~1json/schema`, JSON.parse(request.body))).toBe('');
			}

			// Response
			expect(Object.keys(entry.operation.responses)).toContain(String(status));
			expect(validate(`${prefix}/responses/${status}/content/application~1json/schema`, operation.response)).toBe('');
		});
	}
});

test('render sends a body even without values', async () => {
	const { client, requests } = clientWith(json(200, payloads.RENDERED_TEMPLATE));
	await client.templates.render(payloads.TEMPLATE_ID);
	expect(only(requests).body).toBe('{}');
});

test('authentication matches the document', async () => {
	const { client, requests } = clientWith(json(200, payloads.ASSET_PAGE));
	await client.assets.list();
	expect(only(requests).headers.get(spec.components.securitySchemes.ApiKeyHeader.name)).toBe(API_KEY);
});
