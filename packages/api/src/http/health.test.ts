import { describe, expect, test } from 'bun:test';
import { DatabaseHealthError } from '@templr/database/health';
import { healthResponse } from './health';

describe('healthResponse', () => {
	test('returns 200 when the database responds', async () => {
		const response = await healthResponse(() => Promise.resolve({ data: { latencyMs: 1 }, ok: true }));

		expect(response.status).toBe(200);
		expect(await response.json()).toEqual({ status: 'ok' });
		expect(response.headers.get('cache-control')).toBe('no-store');
	});

	test('returns 503 without internal details when the database does not respond', async () => {
		const error = new DatabaseHealthError('unavailable', 'The database is unavailable.', new Error('password authentication failed for user "templr"'));
		const response = await healthResponse(() => Promise.resolve({ error, ok: false }));

		expect(response.status).toBe(503);
		expect(await response.json()).toEqual({ status: 'unavailable' });
		expect(response.headers.get('cache-control')).toBe('no-store');
	});
});
