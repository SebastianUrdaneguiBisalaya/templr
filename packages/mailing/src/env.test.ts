import { describe, expect, test } from 'bun:test';
import { configFromEnv } from './env';
import { Mailer } from './mailer';

describe('configFromEnv', () => {
	test('reads the SMTP settings', () => {
		const config = configFromEnv({
			MAILING_FROM: 'Templr <no-reply@example.com>',
			MAILING_PROVIDER: 'smtp',
			SMTP_HOST: 'smtp.example.com',
			SMTP_PASSWORD: 'secret',
			SMTP_PORT: '465',
			SMTP_SECURE: 'true',
			SMTP_USER: 'user',
		});
		expect(config.ok && config.data).toEqual({
			defaults: { from: 'Templr <no-reply@example.com>', replyTo: undefined },
			transport: { host: 'smtp.example.com', password: 'secret', port: 465, provider: 'smtp', secure: true, user: 'user' },
		});
	});

	test('reads the Resend settings', () => {
		const config = configFromEnv({ MAILING_PROVIDER: 'resend', RESEND_API_KEY: 're_123' });
		expect(config.ok && config.data.transport).toEqual({ apiKey: 're_123', provider: 'resend' });
	});

	test('reads the Mailgun settings', () => {
		const config = configFromEnv({ MAILGUN_API_KEY: 'key', MAILGUN_DOMAIN: 'mg.example.com', MAILGUN_REGION: 'eu', MAILING_PROVIDER: 'mailgun' });
		expect(config.ok && config.data.transport).toEqual({ apiKey: 'key', domain: 'mg.example.com', provider: 'mailgun', region: 'eu' });
	});

	test('treats empty values as unset', () => {
		const config = configFromEnv({ MAILING_PROVIDER: 'resend', MAILING_REPLY_TO: '', RESEND_API_KEY: 're_123' });
		expect(config.ok && config.data.defaults).toEqual({ from: undefined, replyTo: undefined });
	});

	test('rejects a missing or unknown provider', () => {
		for (const MAILING_PROVIDER of [undefined, '', 'sendgrid']) {
			const config = configFromEnv({ MAILING_PROVIDER });
			expect(config.ok).toBe(false);
			expect(config.error?.code).toBe('invalid_configuration');
		}
	});

	test('rejects invalid SMTP values', () => {
		const config = configFromEnv({ MAILING_PROVIDER: 'smtp', SMTP_HOST: 'smtp.example.com', SMTP_PORT: 'abc', SMTP_SECURE: 'yes' });
		expect(config.error?.issues).toEqual(['SMTP_PORT: SMTP_PORT must be a number.', 'SMTP_SECURE: SMTP_SECURE must be "true" or "false".']);
	});
});

describe('Mailer.fromEnv', () => {
	test('creates the selected provider', () => {
		const smtp = Mailer.fromEnv({ MAILING_PROVIDER: 'smtp', SMTP_HOST: 'smtp.example.com' });
		const resend = Mailer.fromEnv({ MAILING_PROVIDER: 'resend', RESEND_API_KEY: 're_123' });
		const mailgun = Mailer.fromEnv({ MAILGUN_API_KEY: 'key', MAILGUN_DOMAIN: 'mg.example.com', MAILING_PROVIDER: 'mailgun' });
		expect([smtp.data?.provider, resend.data?.provider, mailgun.data?.provider]).toEqual(['smtp', 'resend', 'mailgun']);
	});

	test('reports missing provider credentials', () => {
		expect(Mailer.fromEnv({ MAILING_PROVIDER: 'smtp' }).error?.issues).toEqual(['transport.host: The SMTP host is required.']);
		expect(Mailer.fromEnv({ MAILING_PROVIDER: 'resend' }).error?.issues).toEqual(['transport.apiKey: The Resend API key is required.']);
		expect(Mailer.fromEnv({ MAILGUN_API_KEY: 'key', MAILING_PROVIDER: 'mailgun' }).error?.issues).toEqual(['transport.domain: The Mailgun domain is required.']);
	});

	test('applies the SMTP defaults', () => {
		const config = configFromEnv({ MAILING_PROVIDER: 'smtp', SMTP_HOST: 'smtp.example.com' });
		expect(config.ok && config.data.transport).toMatchObject({ port: undefined, secure: undefined });
		expect(Mailer.fromEnv({ MAILING_PROVIDER: 'smtp', SMTP_HOST: 'smtp.example.com' }).ok).toBe(true);
	});
});
