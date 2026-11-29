import { describe, expect, test } from 'bun:test';
import type { OutgoingEmail } from '../types';
import { createMailgunProvider, type Fetch, toMailgunForm } from './mailgun';

const email: OutgoingEmail = {
	attachments: [
		{ content: new TextEncoder().encode('report'), contentType: 'text/plain', filename: 'report.txt' },
		{ content: new Uint8Array([1, 2, 3]), contentId: 'logo.png', contentType: 'image/png', filename: 'logo.png' },
	],
	bcc: ['audit@example.com'],
	cc: [],
	from: '"Templr" <no-reply@example.com>',
	headers: { 'X-Priority': '1' },
	html: '<p>Hi</p>',
	replyTo: ['support@example.com', 'team@example.com'],
	subject: 'Hello',
	to: ['jane@example.com', 'john@example.com'],
};

interface Call {
	readonly init: RequestInit;
	readonly url: string;
}

function fakeFetch(status: number, body: object): { readonly calls: Call[]; readonly fetcher: Fetch } {
	const calls: Call[] = [];
	const fetcher: Fetch = async (url, init) => {
		calls.push({ init, url });
		return await Promise.resolve(Response.json(body, { status }));
	};
	return { calls, fetcher };
}

const config = { apiKey: 'key-123', domain: 'mg.example.com', provider: 'mailgun' as const, region: 'eu' as const };

describe('toMailgunForm', () => {
	test('maps every field of the email', () => {
		const form = toMailgunForm(email);
		expect(form.getAll('to')).toEqual(['jane@example.com', 'john@example.com']);
		expect(form.getAll('cc')).toEqual([]);
		expect(form.get('bcc')).toBe('audit@example.com');
		expect(form.get('h:Reply-To')).toBe('support@example.com, team@example.com');
		expect(form.get('h:X-Priority')).toBe('1');
		expect(form.get('text')).toBeNull();
		expect((form.get('attachment') as File).name).toBe('report.txt'); // FormData.get returns File for appended Blobs.
		expect((form.get('inline') as File).name).toBe('logo.png');
	});
});

describe('createMailgunProvider', () => {
	test('posts to the regional API with basic auth', async () => {
		const { calls, fetcher } = fakeFetch(200, { id: '<id@mg.example.com>', message: 'Queued.' });
		const result = await createMailgunProvider(config, fetcher).send(email);

		expect(result).toEqual({ data: { id: '<id@mg.example.com>' }, ok: true });
		expect(calls[0]?.url).toBe('https://api.eu.mailgun.net/v3/mg.example.com/messages');
		expect(calls[0]?.init.headers).toEqual({ Authorization: `Basic ${Buffer.from('api:key-123').toString('base64')}` });
	});

	test('maps API errors to error codes', async () => {
		for (const [status, code] of [
			[401, 'unauthorized'],
			[404, 'not_found'],
			[429, 'rate_limited'],
			[400, 'validation_error'],
			[500, 'transport_error'],
		] as const) {
			const { fetcher } = fakeFetch(status, { message: 'Nope.' });
			const result = await createMailgunProvider(config, fetcher).send(email);
			expect(result.error).toMatchObject({ code, message: 'Nope.', provider: 'mailgun', statusCode: status });
		}
	});

	test('returns network failures', async () => {
		const fetcher: Fetch = async () => await Promise.reject(new Error('socket hang up'));
		const result = await createMailgunProvider(config, fetcher).send(email);
		expect(result.error).toMatchObject({ code: 'transport_error', message: 'socket hang up' });
	});
});
