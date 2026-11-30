import { describe, expect, test } from 'bun:test';
import { createLogger } from '@templr/logging';
import { withRequestLog } from './request-log';

/** A JSON logger that keeps its entries in memory. */
function capture() {
	const entries: Record<string, string | number>[] = [];
	const log = createLogger({
		destination: {
			write: chunk =>
				entries.push(
					...chunk
						.split('\n')
						.filter(Boolean)
						.map(line => JSON.parse(line))
				),
		},
		format: 'json',
		level: 'info',
	});
	return { entries, log };
}

const request = () => new Request('http://localhost/api/v1/templates', { headers: { 'x-api-key': 'tpl_secret' }, method: 'GET' });

describe('withRequestLog', () => {
	test('logs method, route, status, duration and workspace once per request', async () => {
		const { entries, log } = capture();
		const handler = withRequestLog(
			'/api/v1/templates',
			(_request, _context: undefined, details) => {
				details.workspaceId = 'w1';
				return Promise.resolve(Response.json([]));
			},
			log
		);

		const response = await handler(request(), undefined);

		expect(response.status).toBe(200);
		expect(entries).toHaveLength(1);
		expect(entries[0]).toMatchObject({ level: 30, method: 'GET', route: '/api/v1/templates', status: 200, workspaceId: 'w1' });
		expect(typeof entries[0]?.durationMs).toBe('number');
		expect(JSON.stringify(entries)).not.toContain('tpl_secret');
	});

	test('logs client errors as warnings and server errors as errors', async () => {
		const { entries, log } = capture();
		await withRequestLog('/a', () => Promise.resolve(new Response(null, { status: 404 })), log)(request(), undefined);
		await withRequestLog('/b', () => Promise.resolve(new Response(null, { status: 500 })), log)(request(), undefined);

		expect(entries.map(entry => entry.level)).toEqual([40, 50]);
	});

	test('logs errors thrown by the handler and answers 500 internal_error', async () => {
		const { entries, log } = capture();
		const response = await withRequestLog('/a', () => Promise.reject(new Error('boom')), log)(request(), undefined);

		expect(response.status).toBe(500);
		expect(await response.json()).toEqual({ error: { code: 'internal_error', issues: [], message: 'Something went wrong. Try again later.' } });
		expect(entries[0]).toMatchObject({ level: 50, status: 500 });
	});
});
