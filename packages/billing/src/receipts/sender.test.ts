import { describe, expect, test } from 'bun:test';
import { Mailer, MailingError, type MailingResult, type MailProvider, type OutgoingEmail, type SentEmail } from '@templr/mailing';
import type { PlatformTemplates } from '@templr/platform-templates';
import { PlatformTemplatesError } from '@templr/platform-templates/errors';
import { mailReceipts } from './sender';
import type { ReceiptVariables } from './variables';

const variables: ReceiptVariables = {
	amount: '10.00',
	billing_period: 'Monthly',
	card_brand: 'visa',
	card_last_four: '4242',
	currency: 'USD',
	date: 'Thu, 03 Dec 2026 12:05:00 GMT',
	payer_email: 'owner@example.com',
	payment_id: 'mp-pay-1',
	plan: 'Pro',
};

/** A mailer whose provider records what it sends and answers with `reply`. */
function recordingMailer(reply: () => MailingResult<SentEmail> = () => ({ data: { id: 'email-1' }, ok: true })) {
	const sent: OutgoingEmail[] = [];
	const provider: MailProvider = {
		name: 'smtp',
		send: email => {
			sent.push(email);
			return Promise.resolve(reply());
		},
	};
	const mailer = Mailer.withProvider(provider, { from: 'billing@example.com' });
	return { mailer: () => mailer, sent };
}

const templatesReturning = (render: PlatformTemplates['render']): Pick<PlatformTemplates, 'render'> => ({ render });

describe('mailReceipts', () => {
	test('sends the rendered receipt template to the recipient', async () => {
		const mail = recordingMailer();
		const requested: string[] = [];
		const templates = templatesReturning((key, values) => {
			requested.push(`${key}:${JSON.stringify(values)}`);
			return Promise.resolve({ data: { html: '<p>Receipt</p>', subject: 'Receipt mp-pay-1', text: 'Receipt' }, ok: true });
		});

		const result = await mailReceipts({ mailer: mail.mailer, templates })({ recipient: 'owner@example.com', variables });

		expect(result.ok).toBe(true);
		expect(requested).toEqual([`billing.receipt:${JSON.stringify(variables)}`]);
		expect(mail.sent[0]).toMatchObject({ html: '<p>Receipt</p>', subject: 'Receipt mp-pay-1', text: 'Receipt', to: ['owner@example.com'] });
		expect(mail.sent[0]?.attachments).toEqual([]);
	});

	test('sends the plain-text receipt while no template is stored', async () => {
		const mail = recordingMailer();
		const templates = templatesReturning(() => Promise.resolve({ error: new PlatformTemplatesError('not_found', 'No template.'), ok: false }));

		const result = await mailReceipts({ mailer: mail.mailer, templates })({ recipient: 'owner@example.com', variables });

		expect(result.ok).toBe(true);
		expect(mail.sent[0]?.html).toBeUndefined();
		expect(mail.sent[0]?.subject).toBe('Your Templr receipt for payment mp-pay-1');
		expect(mail.sent[0]?.text).toContain('Amount: 10.00 USD');
	});

	test('returns mailing_error when the provider fails', async () => {
		const mail = recordingMailer(() => ({ error: new MailingError('transport_error', 'Provider down.', { provider: 'smtp' }), ok: false }));
		const templates = templatesReturning(() => Promise.resolve({ error: new PlatformTemplatesError('not_found', 'No template.'), ok: false }));

		const result = await mailReceipts({ mailer: mail.mailer, templates })({ recipient: 'owner@example.com', variables });

		expect(result.error?.code).toBe('mailing_error');
	});

	test('returns mailing_error when the mailer is not configured', async () => {
		const templates = templatesReturning(() => Promise.reject(new Error('Not expected in this test.')));
		const mailer = () => Mailer.fromEnv({});

		const result = await mailReceipts({ mailer, templates })({ recipient: 'owner@example.com', variables });

		expect(result.error?.code).toBe('mailing_error');
	});
});
