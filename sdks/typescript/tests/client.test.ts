/** Behavior of the client: configuration, requests, results and errors. */

import { describe, expect, spyOn, test } from 'bun:test';
import packageJson from '../package.json' with { type: 'json' };
import {
	APIConnectionError,
	APIError,
	APITimeoutError,
	AuthenticationError,
	BadRequestError,
	ConflictError,
	InternalServerError,
	NotFoundError,
	PayloadTooLargeError,
	PermissionDeniedError,
	RateLimitError,
	Templr,
	TemplrError,
	UnexpectedResponseError,
	UnprocessableEntityError,
	UploadError,
	VERSION,
} from '../src/index.js';
import { API_KEY, BASE_URL, clientWith, json, mockFetch, only } from './mock-fetch.js';
import * as payloads from './payloads.js';

const TEMPLATE_PATH = `/api/v1/templates/${payloads.TEMPLATE_ID}`;

/** Runs a call that must reject, and returns its error. */
async function failure(call: Promise<object>): Promise<Error> {
	try {
		await call;
	} catch (error) {
		if (error instanceof Error) return error;
		throw new Error(`Rejected with a non-error: ${String(error)}`);
	}
	throw new Error('Expected the call to reject');
}

describe('configuration', () => {
	test('VERSION matches package.json', () => {
		expect(VERSION).toBe(packageJson.version);
	});

	test('rejects an empty API key', () => {
		expect(() => new Templr({ apiKey: ' ', baseUrl: BASE_URL })).toThrow(TypeError);
	});

	for (const baseUrl of ['templr.test', 'ftp://templr.test', '/api', '']) {
		test(`rejects the base URL ${JSON.stringify(baseUrl)}`, () => {
			expect(() => new Templr({ apiKey: API_KEY, baseUrl })).toThrow(TypeError);
		});
	}

	test('strips the trailing slash and keeps a path prefix', async () => {
		const { fetch, requests } = mockFetch(json(200, payloads.ASSET_PAGE));
		await new Templr({ apiKey: API_KEY, baseUrl: 'https://example.com/templr/', fetch }).assets.list();
		expect(only(requests).url.href).toBe('https://example.com/templr/api/v1/assets');
	});

	test('sends the API key and identifies the SDK', async () => {
		const { client, requests } = clientWith(json(200, payloads.ASSET_PAGE));
		await client.assets.list();
		const { headers } = only(requests);
		expect(headers.get('x-api-key')).toBe(API_KEY);
		expect(headers.get('accept')).toBe('application/json');
		expect(headers.get('user-agent')).toBe(`templr-typescript/${VERSION}`);
		expect(headers.has('content-type')).toBe(false);
	});

	test('uses the global fetch by default', async () => {
		const reply = () => Promise.resolve(json(200, payloads.ASSET_PAGE));
		const spy = spyOn(globalThis, 'fetch').mockImplementation(Object.assign(reply, { preconnect: globalThis.fetch.preconnect }));
		try {
			await new Templr({ apiKey: API_KEY, baseUrl: BASE_URL }).assets.list();
			expect(spy).toHaveBeenCalledTimes(1);
		} finally {
			spy.mockRestore();
		}
	});
});

describe('templates', () => {
	test('lists published templates', async () => {
		const { client, requests } = clientWith(json(200, payloads.TEMPLATE_VERSION_SUMMARY_PAGE));
		const page = await client.templates.list({ cursor: 'cursor-1', limit: 5 });
		expect(Object.fromEntries(only(requests).url.searchParams)).toEqual({ cursor: 'cursor-1', limit: '5' });
		expect(page.total).toBe(21);
		expect(page.nextCursor).toBe('cursor-2');
		expect(page.items[0]?.templateId).toBe(payloads.TEMPLATE_ID);
		expect(page.items[0]?.publishedAt).toEqual(new Date('2026-11-03T08:15:00.000Z'));
	});

	test('lists drafts', async () => {
		const { client, requests } = clientWith(json(200, payloads.TEMPLATE_SUMMARY_PAGE));
		const page = await client.templates.listDrafts();
		expect(Object.fromEntries(only(requests).url.searchParams)).toEqual({ draft: 'true' });
		expect(page.nextCursor).toBeNull();
		expect(page.items[0]?.name).toBe('Welcome');
	});

	test('lists published templates and drafts oldest first', async () => {
		const { client, requests } = clientWith(json(200, payloads.TEMPLATE_VERSION_SUMMARY_PAGE), json(200, payloads.TEMPLATE_SUMMARY_PAGE));
		await client.templates.list({ order: 'asc' });
		await client.templates.listDrafts({ cursor: 'cursor-1', order: 'asc' });
		expect(requests.map(request => Object.fromEntries(request.url.searchParams))).toEqual([{ order: 'asc' }, { cursor: 'cursor-1', draft: 'true', order: 'asc' }]);
	});

	test('gets the published version with its document', async () => {
		const { client, requests } = clientWith(json(200, payloads.TEMPLATE_VERSION));
		const version = await client.templates.get(payloads.TEMPLATE_ID);
		expect(only(requests).url.search).toBe('');
		expect(version.version).toBe(3);
		const paragraph = version.document.content[0];
		expect(paragraph?.attrs).toEqual({ align: 'left', spacing: null });
		expect(paragraph?.content?.[2]?.marks?.[0]?.type).toBe('bold');
	});

	test('gets the draft', async () => {
		const { client, requests } = clientWith(json(200, payloads.TEMPLATE));
		const template = await client.templates.getDraft(payloads.TEMPLATE_ID);
		expect(Object.fromEntries(only(requests).url.searchParams)).toEqual({ draft: 'true' });
		expect(template.updatedAt.getUTCFullYear()).toBe(2026);
	});

	test('renders with values', async () => {
		const { client, requests } = clientWith(json(200, payloads.RENDERED_TEMPLATE));
		const email = await client.templates.render(payloads.TEMPLATE_ID, { draft: true, values: { name: 'Ada' } });
		const request = only(requests);
		expect(request.method).toBe('POST');
		expect(request.url.pathname).toBe(`${TEMPLATE_PATH}/render`);
		expect(request.body).toBe('{"values":{"name":"Ada"}}');
		expect(request.headers.get('content-type')).toBe('application/json');
		expect(Object.fromEntries(request.url.searchParams)).toEqual({ draft: 'true' });
		expect(email.text).toBe('Hello Ada!');
	});

	test('escapes ids in the path', async () => {
		const { client, requests } = clientWith(json(404, payloads.errorBody('not_found', 'x')));
		expect(await failure(client.templates.get('../assets'))).toBeInstanceOf(NotFoundError);
		expect(only(requests).url.pathname).toBe('/api/v1/templates/..%2Fassets');
	});

	test('results are frozen and drop unknown fields', async () => {
		const { client } = clientWith(json(200, { ...payloads.TEMPLATE_VERSION, newField: 1 }));
		const version = await client.templates.get(payloads.TEMPLATE_ID);
		expect(Object.isFrozen(version)).toBe(true);
		expect('newField' in version).toBe(false);
	});
});

describe('template variables', () => {
	test('lists the variables of the published version', async () => {
		const { client, requests } = clientWith(json(200, payloads.TEMPLATE_VARIABLE_LIST));
		const variables = await client.templates.listVariables(payloads.TEMPLATE_ID);
		const request = only(requests);
		expect(request.url.pathname).toBe(`${TEMPLATE_PATH}/variables`);
		expect(request.url.search).toBe('');
		expect(variables).toEqual([
			{ fallback: 'there', key: 'name' },
			{ fallback: null, key: 'plan' },
		]);
	});

	test('lists the variables of the draft', async () => {
		const { client, requests } = clientWith(json(200, payloads.TEMPLATE_VARIABLE_LIST));
		await client.templates.listVariables(payloads.TEMPLATE_ID, { draft: true });
		expect(Object.fromEntries(only(requests).url.searchParams)).toEqual({ draft: 'true' });
	});

	test('renames a variable', async () => {
		const { client, requests } = clientWith(json(200, payloads.TEMPLATE_VARIABLE));
		const variable = await client.templates.updateVariable(payloads.TEMPLATE_ID, 'name', { key: 'first_name' });
		const request = only(requests);
		expect(request.method).toBe('PATCH');
		expect(request.url.pathname).toBe(`${TEMPLATE_PATH}/variables/name`);
		expect(request.body).toBe('{"key":"first_name"}');
		expect(request.headers.get('content-type')).toBe('application/json');
		expect(variable.fallback).toBe('there');
	});

	for (const [fallback, body] of [
		[null, '{"fallback":null}'],
		['friend', '{"fallback":"friend"}'],
	] as const) {
		test(`sets the fallback to ${JSON.stringify(fallback)}`, async () => {
			const { client, requests } = clientWith(json(200, payloads.TEMPLATE_VARIABLE));
			await client.templates.updateVariable(payloads.TEMPLATE_ID, 'name', { fallback });
			expect(only(requests).body).toBe(body);
		});
	}

	test('raises a conflict when the new key is taken', async () => {
		const { client } = clientWith(json(409, payloads.errorBody('conflict', 'Another variable already has this key.')));
		const error = await failure(client.templates.updateVariable(payloads.TEMPLATE_ID, 'name', { key: 'plan' }));
		expect(error).toBeInstanceOf(ConflictError);
		expect(error).toHaveProperty('code', 'conflict');
	});

	test('creates a template without a brand kit unless one is given', async () => {
		const { client, requests } = clientWith(json(201, payloads.SAVED_TEMPLATE));
		const created = await client.templates.create({ document: payloads.WRITTEN_DOCUMENT, name: 'Welcome' });
		expect(JSON.parse(only(requests).body ?? '')).toEqual({ document: payloads.WRITTEN_DOCUMENT, name: 'Welcome' });
		expect(created.editorUrl).toBe(payloads.SAVED_TEMPLATE.editorUrl);
	});

	test('updates only the given fields of the draft', async () => {
		const { client, requests } = clientWith(json(200, payloads.SAVED_TEMPLATE));
		await client.templates.update(payloads.TEMPLATE_ID, { brandKitId: null });
		expect(only(requests).body).toBe('{"brandKitId":null}');
	});
});

describe('assets', () => {
	test('uploads in one call', async () => {
		const { client, requests } = clientWith(json(201, payloads.ASSET_UPLOAD), new Response(null, { status: 204 }), json(200, payloads.ASSET));
		const asset = await client.assets.upload(new Uint8Array([137, 80, 78, 71]), { contentType: 'image/png' });

		const [create, bucket, confirm] = requests;
		expect(create?.body).toBe('{"contentType":"image/png","sizeBytes":4}');
		expect(bucket?.url.href).toBe('https://bucket.example.com/');
		expect(bucket?.method).toBe('POST');
		expect(bucket?.headers.has('x-api-key')).toBe(false);
		expect([...(bucket?.form?.keys() ?? [])]).toEqual(['key', 'policy', 'file']);
		const file = bucket?.form?.get('file');
		expect(file).toBeInstanceOf(Blob);
		if (!(file instanceof Blob)) throw new Error('The file field is not a Blob');
		expect(file.type).toBe('image/png');
		expect(new Uint8Array(await file.arrayBuffer())).toEqual(new Uint8Array([137, 80, 78, 71]));
		expect(confirm?.url.pathname).toBe(`/api/v1/assets/${payloads.ASSET_ID}/confirm`);
		expect(asset.id).toBe(payloads.ASSET_ID);
	});

	test('uploads a Blob with its size', async () => {
		const { client, requests } = clientWith(json(201, payloads.ASSET_UPLOAD), new Response(null, { status: 204 }), json(200, payloads.ASSET));
		await client.assets.upload(new Blob(['GIF89a']), { contentType: 'image/gif' });
		expect(requests[0]?.body).toBe('{"contentType":"image/gif","sizeBytes":6}');
	});

	test('sends the file name of a File, or the one given', async () => {
		const { client, requests } = clientWith(
			json(201, payloads.ASSET_UPLOAD),
			new Response(null, { status: 204 }),
			json(200, payloads.ASSET),
			json(201, payloads.ASSET_UPLOAD),
			new Response(null, { status: 204 }),
			json(200, payloads.ASSET)
		);
		await client.assets.upload(new File(['GIF89a'], 'logo.gif'), { contentType: 'image/gif' });
		await client.assets.upload(new Uint8Array([1]), { contentType: 'image/png', name: 'banner.png' });
		expect(requests[0]?.body).toBe('{"contentType":"image/gif","sizeBytes":6,"name":"logo.gif"}');
		expect(requests[3]?.body).toBe('{"contentType":"image/png","sizeBytes":1,"name":"banner.png"}');
	});

	test('reads assets of instances without file names', async () => {
		const { name: _, ...older } = payloads.ASSET;
		const { client } = clientWith(json(200, older));
		expect((await client.assets.confirm(payloads.ASSET_ID)).name).toBeNull();
	});

	test('reads assets of instances without folders, descriptions, sizes in pixels or previews', async () => {
		const { description: _, folderId: __, height: ___, previewUrl: ____, width: _____, ...older } = payloads.ASSET;
		const { client } = clientWith(json(200, older));
		expect(await client.assets.confirm(payloads.ASSET_ID)).toMatchObject({ description: null, folderId: null, height: null, previewUrl: payloads.ASSET.url, width: null });
	});

	test('lists by folder and search, sending only the options given', async () => {
		const { client, requests } = clientWith(json(200, payloads.ASSET_PAGE), json(200, payloads.ASSET_PAGE));
		await client.assets.list({ folder: 'root', search: 'logo' });
		await client.assets.list();
		expect(requests[0]?.url.search).toBe('?folder=root&search=logo');
		expect(requests[1]?.url.search).toBe('');
	});

	test('imports from a URL and updates, sending only the fields given', async () => {
		const { client, requests } = clientWith(json(201, payloads.ASSET), json(200, payloads.ASSET));
		await client.assets.importFromUrl('https://images.example.com/logo.png');
		await client.assets.update(payloads.ASSET_ID, { folderId: null });
		expect(requests[0]?.body).toBe('{"url":"https://images.example.com/logo.png"}');
		expect(requests[1]?.method).toBe('PATCH');
		expect(requests[1]?.body).toBe('{"folderId":null}');
	});

	test('lists the folders as an array', async () => {
		const { client } = clientWith(json(200, payloads.ASSET_FOLDER_LIST));
		expect((await client.assetFolders.list()).map(folder => folder.name)).toEqual(['Summer sale']);
	});

	test('upload throws when the bucket rejects the file', async () => {
		const { client, requests } = clientWith(json(201, payloads.ASSET_UPLOAD), new Response('<Error><Code>AccessDenied</Code></Error>', { status: 403 }));
		const error = await failure(client.assets.upload(new Uint8Array([1]), { contentType: 'image/png' }));
		expect(error).toBeInstanceOf(UploadError);
		expect(error).toMatchObject({ body: '<Error><Code>AccessDenied</Code></Error>', code: 'upload_failed', status: 403 });
		expect(requests).toHaveLength(2);
	});

	test('upload throws a connection error when the bucket is unreachable', async () => {
		const { client } = clientWith(json(201, payloads.ASSET_UPLOAD), new TypeError('fetch failed'));
		const error = await failure(client.assets.upload(new Uint8Array([1]), { contentType: 'image/png' }));
		expect(error).toBeInstanceOf(APIConnectionError);
		expect(error.message).toContain('storage bucket');
	});

	test('upload flow', async () => {
		const { client, requests } = clientWith(json(201, payloads.ASSET_UPLOAD), json(200, payloads.ASSET));
		const upload = await client.assets.createUpload({ contentType: 'image/png', sizeBytes: 2048 });
		const asset = await client.assets.confirm(upload.assetId);

		const [create, confirm] = requests;
		expect(create?.body).toBe('{"contentType":"image/png","sizeBytes":2048}');
		expect(confirm?.method).toBe('POST');
		expect(confirm?.url.pathname).toBe(`/api/v1/assets/${payloads.ASSET_ID}/confirm`);
		expect(confirm?.body).toBeNull();
		expect(upload.upload.fields['key']).toBe('assets/logo.png');
		expect(upload.expiresAt).toEqual(new Date('2026-11-04T09:10:00.000Z'));
		expect(asset.sizeBytes).toBe(2048);
		expect(asset.name).toBe('logo.png');
	});

	test('lists and deletes', async () => {
		const { client, requests } = clientWith(json(200, payloads.ASSET_PAGE), json(200, payloads.DELETED));
		expect((await client.assets.list()).total).toBe(1);
		expect((await client.assets.delete(payloads.ASSET_ID)).id).toBe(payloads.ASSET_ID);
		expect(requests[1]?.method).toBe('DELETE');
	});

	test('lists audit events', async () => {
		const { client, requests } = clientWith(json(200, payloads.AUDIT_EVENT_PAGE));
		const page = await client.auditEvents.list({ limit: 10 });
		expect(requests[0]?.url.pathname).toBe('/api/v1/audit-events');
		expect(requests[0]?.url.searchParams.get('limit')).toBe('10');
		expect(page.items[0]?.createdAt).toEqual(new Date('2026-12-01T10:00:00.000Z'));
		expect(page.items[0]?.actor).toEqual({ id: 'user-1', type: 'user' });
	});

	test('iterates over every audit event, page by page', async () => {
		const first = { ...payloads.AUDIT_EVENT_PAGE, nextCursor: 'next', total: 2 };
		const second = { items: [{ ...payloads.AUDIT_EVENT, id: 'second' }], nextCursor: null, total: 2 };
		const { client, requests } = clientWith(json(200, first), json(200, second));
		const ids: string[] = [];
		for await (const event of client.auditEvents.listAll({ limit: 1 })) ids.push(event.id);
		expect(ids).toEqual([payloads.AUDIT_EVENT.id, 'second']);
		expect(requests.map(request => request.url.searchParams.get('cursor'))).toEqual([null, 'next']);
		expect(requests.every(request => request.url.searchParams.get('limit') === '1')).toBe(true);
	});

	test('lists payments with their receipt links', async () => {
		const { client, requests } = clientWith(json(200, payloads.PAYMENT_PAGE));
		const page = await client.payments.list({ limit: 10 });
		expect(requests[0]?.url.pathname).toBe('/api/v1/payments');
		expect(requests[0]?.url.searchParams.get('limit')).toBe('10');
		expect(page.items[0]?.paidAt).toEqual(new Date('2026-12-01T10:00:05.000Z'));
		expect(page.items[0]?.receiptUrl).toBe(payloads.PAYMENT.receiptUrl);
	});

	test('reads payments without a receipt or an approval date', async () => {
		const pending = { ...payloads.PAYMENT, paidAt: null, receiptUrl: null, status: 'pending' };
		const { client } = clientWith(json(200, { items: [pending], nextCursor: null, total: 1 }));
		const page = await client.payments.list();
		expect(page.items[0]).toMatchObject({ paidAt: null, receiptUrl: null, status: 'pending' });
	});

	test('iterates over every payment, page by page', async () => {
		const first = { ...payloads.PAYMENT_PAGE, nextCursor: 'next', total: 2 };
		const second = { items: [{ ...payloads.PAYMENT, id: 'second' }], nextCursor: null, total: 2 };
		const { client, requests } = clientWith(json(200, first), json(200, second));
		const ids: string[] = [];
		for await (const payment of client.payments.listAll({ limit: 1 })) ids.push(payment.id);
		expect(ids).toEqual([payloads.PAYMENT.id, 'second']);
		expect(requests.map(request => request.url.searchParams.get('cursor'))).toEqual([null, 'next']);
	});

	test('gets the OpenAPI document', async () => {
		const { client } = clientWith(json(200, { openapi: '3.1.0' }));
		expect((await client.getOpenApiDocument())['openapi']).toBe('3.1.0');
	});
});

describe('errors', () => {
	const cases = [
		[400, 'validation_error', BadRequestError],
		[401, 'unauthorized', AuthenticationError],
		[403, 'forbidden', PermissionDeniedError],
		[404, 'not_found', NotFoundError],
		[409, 'upload_missing', ConflictError],
		[413, 'payload_too_large', PayloadTooLargeError],
		[418, 'teapot', APIError],
		[422, 'invalid_document', UnprocessableEntityError],
		[500, 'render_failed', InternalServerError],
		[503, 'storage_not_configured', InternalServerError],
	] as const;

	for (const [status, code, errorClass] of cases) {
		test(`maps ${status} to ${errorClass.name}`, async () => {
			const { client } = clientWith(json(status, payloads.errorBody(code, 'Nope.', ['a', 'b'])));
			const error = await failure(client.templates.get(payloads.TEMPLATE_ID));
			expect(error).toBeInstanceOf(errorClass);
			if (!(error instanceof APIError)) throw error;
			expect(error).toBeInstanceOf(TemplrError);
			expect(error.name).toBe(errorClass.name);
			expect(error.status).toBe(status);
			expect(error.code).toBe(code);
			expect(error.issues).toEqual(['a', 'b']);
			expect(error.message).toBe(`${status} ${code}: Nope.`);
		});
	}

	test('rate limit carries Retry-After', async () => {
		const { client } = clientWith(json(429, payloads.errorBody('rate_limited', 'Slow down.'), { 'retry-after': '12' }));
		const error = await failure(client.templates.get(payloads.TEMPLATE_ID));
		if (!(error instanceof RateLimitError)) throw error;
		expect(error.retryAfter).toBe(12);
	});

	test('error without a Templr body', async () => {
		const { client } = clientWith(new Response('<html>Bad gateway</html>', { status: 502 }));
		const error = await failure(client.templates.get(payloads.TEMPLATE_ID));
		if (!(error instanceof InternalServerError)) throw error;
		expect(error.code).toBe('unknown_error');
		expect(error.issues).toEqual([]);
	});

	test('unexpected success body', async () => {
		const { client } = clientWith(json(200, { id: 'only' }));
		const error = await failure(client.templates.get(payloads.TEMPLATE_ID));
		if (!(error instanceof UnexpectedResponseError)) throw error;
		expect(error.code).toBe('unexpected_response');
		expect(error.status).toBe(200);
		expect(error.body).toBe('{"id":"only"}');
	});

	test('success body that is not JSON', async () => {
		const { client } = clientWith(new Response('ok', { status: 200 }));
		expect(await failure(client.templates.get(payloads.TEMPLATE_ID))).toBeInstanceOf(UnexpectedResponseError);
	});

	test('timeout', async () => {
		const { client } = clientWith(new DOMException('The operation timed out.', 'TimeoutError'));
		const error = await failure(client.templates.get(payloads.TEMPLATE_ID));
		if (!(error instanceof APITimeoutError)) throw error;
		expect(error.code).toBe('timeout');
		expect(error).toBeInstanceOf(APIConnectionError);
	});

	test('a real timeout aborts the request', async () => {
		const fetch = (_input: URL, init: RequestInit) =>
			new Promise<Response>((_resolve, reject) => {
				init.signal?.addEventListener('abort', () => reject(init.signal?.reason));
			});
		const client = new Templr({ apiKey: API_KEY, baseUrl: BASE_URL, fetch, timeoutMs: 10 });
		expect(await failure(client.templates.get(payloads.TEMPLATE_ID))).toBeInstanceOf(APITimeoutError);
	});

	test('connection error', async () => {
		const { client } = clientWith(new TypeError('fetch failed'));
		const error = await failure(client.templates.get(payloads.TEMPLATE_ID));
		if (!(error instanceof APIConnectionError)) throw error;
		expect(error.code).toBe('connection_error');
		expect(error.cause).toBeInstanceOf(TypeError);
	});
});
