import { describe, expect, test } from 'bun:test';
import type { OutgoingEmail } from '../types';
import { createSmtpProvider, type SmtpMessage, type SmtpTransport, toSmtpMessage } from './smtp';

const email: OutgoingEmail = {
	attachments: [{ content: new Uint8Array([1, 2, 3]), contentId: 'logo', contentType: 'image/png', filename: 'logo.png' }],
	bcc: [],
	cc: ['team@example.com'],
	from: 'no-reply@example.com',
	headers: {},
	replyTo: [],
	subject: 'Hello',
	text: 'Hi!',
	to: ['jane@example.com'],
};

const config = { host: 'smtp.example.com', port: 587, provider: 'smtp' as const, secure: false };

describe('toSmtpMessage', () => {
	test('maps attachments to Nodemailer attachments', () => {
		const message = toSmtpMessage(email);
		expect(message.attachments).toEqual([{ cid: 'logo', content: Buffer.from([1, 2, 3]), contentType: 'image/png', filename: 'logo.png' }]);
		expect(message.html).toBeUndefined();
		expect(message.text).toBe('Hi!');
	});
});

describe('createSmtpProvider', () => {
	test('returns the message id', async () => {
		const sent: SmtpMessage[] = [];
		const transport: SmtpTransport = {
			sendMail: async message => {
				sent.push(message);
				return await Promise.resolve({ messageId: '<abc@example.com>' });
			},
		};

		const result = await createSmtpProvider(config, transport).send(email);
		expect(result).toEqual({ data: { id: '<abc@example.com>' }, ok: true });
		expect(sent[0]?.cc).toEqual(['team@example.com']);
	});

	test('maps authentication errors', async () => {
		const transport: SmtpTransport = { sendMail: async () => await Promise.reject(Object.assign(new Error('Invalid login'), { code: 'EAUTH' })) };
		const result = await createSmtpProvider(config, transport).send(email);
		expect(result.error).toMatchObject({ code: 'unauthorized', message: 'Invalid login', provider: 'smtp' });
	});

	test('maps connection errors', async () => {
		const transport: SmtpTransport = { sendMail: async () => await Promise.reject(Object.assign(new Error('Connection timeout'), { code: 'ETIMEDOUT' })) };
		const result = await createSmtpProvider(config, transport).send(email);
		expect(result.error).toMatchObject({ code: 'transport_error', provider: 'smtp' });
	});
});
