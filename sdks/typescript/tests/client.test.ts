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

describe('assets', () => {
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
	});

	test('lists and deletes', async () => {
		const { client, requests } = clientWith(json(200, payloads.ASSET_PAGE), json(200, payloads.DELETED));
		expect((await client.assets.list()).total).toBe(1);
		expect((await client.assets.delete(payloads.ASSET_ID)).id).toBe(payloads.ASSET_ID);
		expect(requests[1]?.method).toBe('DELETE');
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
