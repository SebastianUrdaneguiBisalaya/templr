import { describe, expect, test } from 'bun:test';
import { pingDatabase } from './health';

describe('pingDatabase', () => {
	test('reports a healthy database', async () => {
		const queries: string[] = [];
		const result = await pingDatabase({
			query: text => {
				queries.push(text);
				return Promise.resolve({ rows: [] });
			},
		});

		expect(result.ok).toBe(true);
		expect(queries).toEqual(['SELECT 1']);
	});

	test('reports an unavailable database when the query fails', async () => {
		const result = await pingDatabase({ query: () => Promise.reject(new Error('connect ECONNREFUSED')) });

		expect(result.ok).toBe(false);
		expect(result.ok ? undefined : result.error.code).toBe('unavailable');
	});

	test('reports a timeout when the database does not answer', async () => {
		const result = await pingDatabase({ query: () => new Promise<object>(() => undefined) }, 10);

		expect(result.ok).toBe(false);
		expect(result.ok ? undefined : result.error.code).toBe('timeout');
	});
});
