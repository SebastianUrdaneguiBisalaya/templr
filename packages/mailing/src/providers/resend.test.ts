import { describe, expect, test } from 'bun:test';
import type { OutgoingEmail } from '../types';
import { createResendProvider, type ResendClient, toResendEmail } from './resend';

const email: OutgoingEmail = {
	attachments: [],
	bcc: [],
	cc: [],
	from: 'no-reply@example.com',
	headers: { 'X-Priority': '1' },
	html: '<p>Hi</p>',
	replyTo: ['support@example.com'],
	subject: 'Hello',
	text: 'Hi!',
	to: ['jane@example.com'],
};

const config = { apiKey: 're_123', provider: 'resend' as const };

function client(response: Awaited<ReturnType<ResendClient['emails']['send']>>): ResendClient {
	return { emails: { send: async () => await Promise.resolve(response) } };
}

describe('toResendEmail', () => {
	test('omits empty lists', () => {
		expect(toResendEmail(email)).toEqual({
			from: 'no-reply@example.com',
			headers: { 'X-Priority': '1' },
			html: '<p>Hi</p>',
			replyTo: ['support@example.com'],
			subject: 'Hello',
			text: 'Hi!',
			to: ['jane@example.com'],
		});
	});
});

describe('createResendProvider', () => {
	test('returns the email id', async () => {
		const result = await createResendProvider(config, client({ data: { id: 'id-1' }, error: null, headers: null })).send(email);
		expect(result).toEqual({ data: { id: 'id-1' }, ok: true });
	});

	test('maps API errors', async () => {
		const quota = await createResendProvider(config, client({ data: null, error: { message: 'Quota.', name: 'daily_quota_exceeded', statusCode: 429 }, headers: null })).send(email);
		const key = await createResendProvider(config, client({ data: null, error: { message: 'Bad key.', name: 'invalid_api_key', statusCode: 403 }, headers: null })).send(email);

		expect(quota.error).toMatchObject({ code: 'quota_exceeded', provider: 'resend', statusCode: 429 });
		expect(key.error).toMatchObject({ code: 'unauthorized', message: 'Bad key.' });
	});
});
