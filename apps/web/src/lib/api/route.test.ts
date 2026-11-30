import { describe, expect, test } from 'bun:test';
import { createLogger } from '@templr/logging';
import { apiRoute, preflightRoute } from './route';
import { SECURITY_HEADERS } from './security-headers';

const options = { logger: createLogger({ format: 'json', level: 'silent' }), origins: ['https://app.example.com'] };

const request = (method: string, headers: HeadersInit = {}) => new Request('http://localhost/api/v1/templates', { headers, method });

describe('apiRoute', () => {
	test('sets the security headers on every response', async () => {
		const ok = await apiRoute('/a', () => Promise.resolve(Response.json([])), options)(request('GET'), undefined);
		const failed = await apiRoute('/a', () => Promise.reject(new Error('boom')), options)(request('GET'), undefined);

		for (const response of [ok, failed]) {
			for (const [name, value] of Object.entries(SECURITY_HEADERS)) expect(response.headers.get(name)).toBe(value);
		}
	});

	test('answers thrown errors with the API error format', async () => {
		const response = await apiRoute('/a', () => Promise.reject(new Error('connection string leaked')), options)(request('GET'), undefined);

		expect(response.status).toBe(500);
		expect(await response.json()).toEqual({ error: { code: 'internal_error', issues: [], message: 'Something went wrong. Try again later.' } });
	});

	test('adds Access-Control-Allow-Origin only for allowed origins', async () => {
		const handler = apiRoute('/a', () => Promise.resolve(Response.json([])), options);

		expect((await handler(request('GET', { origin: 'https://app.example.com' }), undefined)).headers.get('access-control-allow-origin')).toBe('https://app.example.com');
		expect((await handler(request('GET', { origin: 'https://evil.example.com' }), undefined)).headers.get('access-control-allow-origin')).toBeNull();
	});
});

describe('preflightRoute', () => {
	const preflight = preflightRoute('/a', ['GET'], options);

	test('allows preflights from allowed origins', async () => {
		const response = await preflight(request('OPTIONS', { 'access-control-request-method': 'GET', origin: 'https://app.example.com' }), {});

		expect(response.status).toBe(204);
		expect(response.headers.get('access-control-allow-origin')).toBe('https://app.example.com');
		expect(response.headers.get('access-control-allow-methods')).toBe('GET, OPTIONS');
		expect(response.headers.get('access-control-allow-headers')).toBe('content-type, x-api-key');
	});

	test('rejects preflights from other origins with 403 cors_forbidden', async () => {
		const response = await preflight(request('OPTIONS', { 'access-control-request-method': 'GET', origin: 'https://evil.example.com' }), {});

		expect(response.status).toBe(403);
		expect(response.headers.get('access-control-allow-origin')).toBeNull();
		expect(await response.json()).toMatchObject({ error: { code: 'cors_forbidden' } });
	});

	test('rejects every browser origin when none is configured', async () => {
		const closed = preflightRoute('/a', ['GET'], { ...options, origins: [] });

		expect((await closed(request('OPTIONS', { origin: 'https://app.example.com' }), {})).status).toBe(403);
	});
});
