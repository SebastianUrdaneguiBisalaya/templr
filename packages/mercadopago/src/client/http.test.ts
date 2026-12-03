import { describe, expect, test } from 'bun:test';
import { z } from 'zod';
import { fakeFetch } from '../test-helpers';
import { configSchema } from './config';
import { codeOfStatus, createHttpClient } from './http';

const config = configSchema.parse({ accessToken: 'TEST-token' });
const schema = z.object({ id: z.string() });

describe('createHttpClient', () => {
	test('authenticates GET requests and builds the query string', async () => {
		const { calls, fetcher } = fakeFetch({ body: { id: 'a' }, status: 200 });
		const result = await createHttpClient(config, fetcher).request({ method: 'GET', path: '/things', query: { limit: 10, skip: undefined }, schema });

		expect(result).toEqual({ data: { id: 'a' }, ok: true });
		expect(calls[0]?.url).toBe('https://api.mercadopago.com/things?limit=10');
		expect(calls[0]?.headers.authorization).toBe('Bearer TEST-token');
		expect(calls[0]?.headers['x-idempotency-key']).toBeUndefined();
	});

	test('sends a JSON body and an idempotency key on writes', async () => {
		const { calls, fetcher } = fakeFetch({ body: { id: 'a' }, status: 201 });
		const http = createHttpClient(config, fetcher);
		await http.request({ body: { name: 'x' }, method: 'POST', path: '/things', schema });
		await http.request({ body: { name: 'x' }, idempotencyKey: 'key-1', method: 'PUT', path: '/things/a', schema });

		expect(calls[0]?.body).toBe('{"name":"x"}');
		expect(calls[0]?.headers['x-idempotency-key']).toMatch(/^[0-9a-f-]{36}$/);
		expect(calls[1]?.headers['x-idempotency-key']).toBe('key-1');
	});

	test('maps API errors with their causes', async () => {
		const { fetcher } = fakeFetch({ body: { cause: [{ code: 106, description: 'Cannot operate between different countries' }], message: 'Invalid card token', status: 400 }, status: 400 });
		const result = await createHttpClient(config, fetcher).request({ method: 'POST', path: '/things', schema });

		expect(result.ok).toBe(false);
		expect(result.error?.code).toBe('bad_request');
		expect(result.error?.message).toBe('Invalid card token');
		expect(result.error?.issues).toEqual(['106: Cannot operate between different countries']);
		expect(result.error?.statusCode).toBe(400);
	});

	test('reports unexpected responses, timeouts and network errors', async () => {
		const unexpected = await createHttpClient(config, fakeFetch({ body: { other: 1 }, status: 200 }).fetcher).request({ method: 'GET', path: '/things', schema });
		expect(unexpected.error?.code).toBe('unexpected_response');

		const timeoutError = new Error('timed out');
		timeoutError.name = 'TimeoutError';
		const timeout = await createHttpClient(config, fakeFetch({ throws: timeoutError }).fetcher).request({ method: 'GET', path: '/things', schema });
		expect(timeout.error?.code).toBe('timeout');

		const network = await createHttpClient(config, fakeFetch({ throws: new TypeError('fetch failed') }).fetcher).request({ method: 'GET', path: '/things', schema });
		expect(network.error?.code).toBe('network_error');
	});

	test('never puts the access token in error messages', async () => {
		const { fetcher } = fakeFetch({ body: {}, status: 401 });
		const result = await createHttpClient(config, fetcher).request({ method: 'GET', path: '/things', schema });
		expect(result.error?.code).toBe('unauthorized');
		expect(result.error?.message).not.toContain('TEST-token');
	});
});

describe('codeOfStatus', () => {
	test('maps every status family', () => {
		expect([400, 401, 403, 404, 422, 429, 500, 503].map(codeOfStatus)).toEqual([
			'bad_request',
			'unauthorized',
			'unauthorized',
			'not_found',
			'bad_request',
			'rate_limited',
			'provider_error',
			'provider_error',
		]);
	});
});
