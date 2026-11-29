import { describe, expect, test } from 'bun:test';
import { readApiKey } from './request';

describe('readApiKey', () => {
	test('reads x-api-key first', () => {
		expect(readApiKey(new Headers({ authorization: 'Bearer templr_b', 'x-api-key': ' templr_a ' }))).toBe('templr_a');
	});

	test('falls back to a bearer token', () => {
		expect(readApiKey(new Headers({ authorization: 'bearer templr_b' }))).toBe('templr_b');
	});

	test('returns null without a key', () => {
		expect(readApiKey(new Headers())).toBeNull();
		expect(readApiKey(new Headers({ authorization: 'Basic abc' }))).toBeNull();
		expect(readApiKey(new Headers({ 'x-api-key': '  ' }))).toBeNull();
	});
});
