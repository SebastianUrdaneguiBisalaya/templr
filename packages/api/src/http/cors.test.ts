import { describe, expect, test } from 'bun:test';
import { corsHeaders, isOriginAllowed, parseCorsOrigins, preflightHeaders } from './cors';

describe('parseCorsOrigins', () => {
	test('allows no browser origin by default', () => {
		expect(parseCorsOrigins(undefined)).toEqual([]);
		expect(parseCorsOrigins('  ')).toEqual([]);
	});

	test('reads a comma-separated list of origins', () => {
		expect(parseCorsOrigins('https://app.example.com, http://localhost:5173/')).toEqual(['https://app.example.com', 'http://localhost:5173']);
	});

	test('reads * as any origin', () => {
		expect(parseCorsOrigins('*')).toBe('*');
	});

	test('rejects entries that are not http(s) origins', () => {
		expect(() => parseCorsOrigins('app.example.com')).toThrow('Invalid API_CORS_ORIGINS');
		expect(() => parseCorsOrigins('ftp://example.com')).toThrow('Invalid API_CORS_ORIGINS');
	});
});

describe('cors headers', () => {
	const origins = ['https://app.example.com'];

	test('only allowed origins get Access-Control-Allow-Origin', () => {
		expect(isOriginAllowed(origins, 'https://evil.example.com')).toBe(false);
		expect(corsHeaders(origins, 'https://evil.example.com')).toEqual({ Vary: 'Origin' });
		expect(corsHeaders(origins, null)).toEqual({ Vary: 'Origin' });
		expect(corsHeaders(origins, 'https://app.example.com')).toMatchObject({ 'Access-Control-Allow-Origin': 'https://app.example.com' });
		expect(corsHeaders('*', 'https://any.example.com')).toMatchObject({ 'Access-Control-Allow-Origin': '*' });
	});

	test('preflights allow the route methods and the api key header', () => {
		expect(preflightHeaders(origins, 'https://app.example.com', ['POST'])).toMatchObject({
			'Access-Control-Allow-Headers': 'content-type, x-api-key',
			'Access-Control-Allow-Methods': 'POST, OPTIONS',
		});
	});
});
