import { describe, expect, test } from 'bun:test';
import type { PlatformTemplates } from '@templr/platform-templates';
import { PlatformTemplatesError } from '@templr/platform-templates/errors';
import { receiptDocuments, receiptFallbackHtml } from './document';
import type { BillingReceiptRow } from './outbox';
import type { ReceiptVariables } from './variables';

const OWNER = '0b6f7c1e-2d3f-4a5b-8c6d-7e8f9a0b1c2d';
const STRANGER = '1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e5f';
const PAYMENT = '2d3e4f5a-6b7c-4d8e-9f0a-1b2c3d4e5f6a';

const variables: ReceiptVariables = {
	amount: '10.00',
	billing_period: 'Monthly',
	card_brand: 'visa',
	card_last_four: '4242',
	currency: 'USD',
	date: 'Thu, 03 Dec 2026 12:05:00 GMT',
	payer_email: 'owner@example.com',
	payment_id: 'mp-pay-1',
	plan: 'Pro <Team>',
};

function receiptRow(stored: BillingReceiptRow['variables'] = variables): BillingReceiptRow {
	const at = new Date('2026-12-03T12:05:00.000Z');
	return {
		attempts: 1,
		createdAt: at,
		id: 'receipt-1',
		lastError: null,
		mercadopagoPaymentId: 'mp-pay-1',
		nextAttemptAt: at,
		paymentId: PAYMENT,
		recipient: 'owner@example.com',
		sentAt: at,
		status: 'sent',
		updatedAt: at,
		variables: stored,
	};
}

/** Receipt documents over one receipt of the owner's payment, rendered with `render`. */
function documents(render: PlatformTemplates['render'], stored?: BillingReceiptRow['variables']) {
	const row = receiptRow(stored);
	return receiptDocuments({
		repository: { findForPayment: (userId, paymentId) => Promise.resolve(userId === OWNER && paymentId === PAYMENT ? row : undefined) },
		templates: { render },
	});
}

const notStored: PlatformTemplates['render'] = () => Promise.resolve({ error: new PlatformTemplatesError('not_found', 'No template.'), ok: false });

describe('receiptDocuments', () => {
	test('renders the receipt template with the stored values', async () => {
		const requested: string[] = [];
		const result = await documents((key, values) => {
			requested.push(`${key}:${JSON.stringify(values)}`);
			return Promise.resolve({ data: { html: '<p>Receipt</p>', subject: 'Receipt', text: 'Receipt' }, ok: true });
		}).forPayment(OWNER, PAYMENT);

		expect(result).toEqual({ data: { html: '<p>Receipt</p>' }, ok: true });
		expect(requested).toEqual([`billing.receipt:${JSON.stringify(variables)}`]);
	});

	test('shows the plain-text receipt while no template is stored', async () => {
		const result = await documents(notStored).forPayment(OWNER, PAYMENT);

		expect(result.data?.html).toContain('Payment ID: mp-pay-1');
		expect(result.data?.html).toContain('Plan: Pro &lt;Team&gt;');
	});

	test('answers not_found for the payment of another user', async () => {
		const result = await documents(notStored).forPayment(STRANGER, PAYMENT);

		expect(result.error?.code).toBe('not_found');
	});

	test('answers not_found when the stored values are invalid', async () => {
		const result = await documents(notStored, { amount: 10 }).forPayment(OWNER, PAYMENT);

		expect(result.error?.code).toBe('not_found');
	});
});

describe('receiptFallbackHtml', () => {
	test('escapes the values', () => {
		const html = receiptFallbackHtml({ ...variables, payer_email: '"a"&b@example.com' });

		expect(html).toStartWith('<!DOCTYPE html>');
		expect(html).toContain('Payer: &quot;a&quot;&amp;b@example.com');
	});
});
