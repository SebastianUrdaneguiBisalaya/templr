import { describe, expect, test } from 'bun:test';
import { success } from './errors';
import { Mailer } from './mailer';
import type { MailingResult, MailProvider, OutgoingEmail, SentEmail } from './types';

/** A provider that records what it is asked to send. */
function fakeProvider(): { readonly provider: MailProvider; readonly sent: OutgoingEmail[] } {
	const sent: OutgoingEmail[] = [];
	const provider: MailProvider = {
		name: 'smtp',
		send: async (email: OutgoingEmail): Promise<MailingResult<SentEmail>> => {
			sent.push(email);
			return await Promise.resolve(success({ id: `email-${sent.length}` }));
		},
	};
	return { provider, sent };
}

function createMailer(defaults = {}) {
	const fake = fakeProvider();
	const created = Mailer.withProvider(fake.provider, defaults);
	if (!created.ok) throw created.error;
	return { mailer: created.data, sent: fake.sent };
}

describe('Mailer.send', () => {
	test('applies the defaults and formats the addresses', async () => {
		const { mailer, sent } = createMailer({ from: { email: 'no-reply@example.com', name: 'Templr' }, replyTo: 'support@example.com' });
		const result = await mailer.send({ subject: 'Hello', text: 'Hi!', to: ['jane@example.com', { email: 'john@example.com', name: 'John "JD" Doe' }] });

		expect(result).toEqual({ data: { id: 'email-1' }, ok: true });
		expect(sent[0]).toEqual({
			attachments: [],
			bcc: [],
			cc: [],
			from: '"Templr" <no-reply@example.com>',
			headers: {},
			replyTo: ['support@example.com'],
			subject: 'Hello',
			text: 'Hi!',
			to: ['jane@example.com', '"John \\"JD\\" Doe" <john@example.com>'],
		});
	});

	test('lets the email override the defaults', async () => {
		const { mailer, sent } = createMailer({ from: 'no-reply@example.com', headers: { 'X-App': 'templr', 'X-Env': 'prod' } });
		await mailer.send({ from: 'Team <team@example.com>', headers: { 'X-Env': 'test' }, html: '<p>Hi</p>', priority: 'high', subject: 'Hello', to: 'jane@example.com' });

		expect(sent[0]?.from).toBe('"Team" <team@example.com>');
		expect(sent[0]?.headers).toEqual({ Importance: 'high', 'X-App': 'templr', 'X-Env': 'test', 'X-MSMail-Priority': 'High', 'X-Priority': '1' });
	});

	test('decodes base64 attachments into bytes', async () => {
		const { mailer, sent } = createMailer({ from: 'no-reply@example.com' });
		await mailer.send({ attachments: [{ content: Buffer.from('hello').toString('base64'), filename: 'hello.txt' }], subject: 'File', text: 'See attached.', to: 'jane@example.com' });

		expect(Buffer.from(sent[0]?.attachments[0]?.content ?? []).toString()).toBe('hello');
	});

	test('rejects an email without sender', async () => {
		const { mailer, sent } = createMailer();
		const result = await mailer.send({ subject: 'Hello', text: 'Hi!', to: 'jane@example.com' });

		expect(result.error?.issues).toEqual(['from: Set a sender on the email or in the mailer defaults.']);
		expect(sent).toHaveLength(0);
	});

	test('reports every validation problem', async () => {
		const { mailer } = createMailer({ from: 'no-reply@example.com' });
		const result = await mailer.send({ headers: { 'X-Bad': 'a\r\nBcc: evil@example.com' }, subject: 'Line\nbreak', to: 'not-an-email' });

		expect(result.error?.code).toBe('validation_error');
		expect(result.error?.issues).toEqual(['headers.X-Bad: Header values must not contain line breaks.', 'subject: The subject must not contain line breaks.', 'to.email: Invalid email address.']);
	});

	test('requires a body', async () => {
		const { mailer } = createMailer({ from: 'no-reply@example.com' });
		const result = await mailer.send({ subject: 'Hello', to: 'jane@example.com' });

		expect(result.error?.issues).toEqual(['html: The email needs an "html" or "text" body.']);
	});
});
