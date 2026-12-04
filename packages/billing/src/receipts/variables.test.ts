import { describe, expect, test } from 'bun:test';
import type { BillingPaymentRow, BillingPlanRow, BillingSubscriptionRow } from '../manage/schemas';
import { billingPeriodOf, type ReceiptSource, receiptFallback, receiptFor } from './variables';

const NOW = new Date('2026-12-03T12:00:00.000Z');
const PAID_AT = new Date('2026-12-03T12:05:00.000Z');

const payment: BillingPaymentRow = {
	amount: 9.5,
	amountRefunded: 0,
	cardLastFourDigits: '4242',
	createdAt: NOW,
	currency: 'PEN',
	id: 'payment-row-1',
	mercadopagoInvoiceId: 'mp-inv-1',
	mercadopagoPaymentId: 'mp-pay-1',
	paidAt: PAID_AT,
	paymentMethodId: 'visa',
	status: 'approved',
	statusDetail: 'accredited',
	subscriptionId: 'subscription-row-1',
	updatedAt: NOW,
	userId: null,
};

const subscription: BillingSubscriptionRow = {
	amount: 9.5,
	cancelledAt: null,
	createdAt: NOW,
	currency: 'PEN',
	frequency: 3,
	frequencyType: 'months',
	id: 'subscription-row-1',
	mercadopagoPlanId: 'mp-plan-1',
	mercadopagoSubscriptionId: 'mp-sub-1',
	nextPaymentAt: null,
	paidUntil: null,
	payerEmail: 'owner@example.com',
	planId: 'plan-row-1',
	status: 'authorized',
	updatedAt: NOW,
	userId: null,
};

const plan: BillingPlanRow = {
	active: true,
	amount: 9.5,
	createdAt: NOW,
	currency: 'PEN',
	description: '',
	frequency: 1,
	frequencyType: 'months',
	id: 'plan-row-1',
	mercadopagoPlanId: 'mp-plan-1',
	name: 'Pro',
	position: 0,
	tierId: null,
	updatedAt: NOW,
};

const source = (overrides: Partial<ReceiptSource> = {}): ReceiptSource => ({ now: NOW, payerEmail: 'mp-payer@example.com', payment, plan, subscription, ...overrides });

describe('receiptFor', () => {
	test('maps the payment, its subscription and its plan to the template variables', () => {
		expect(receiptFor(source())).toEqual({
			mercadopagoPaymentId: 'mp-pay-1',
			paymentId: 'payment-row-1',
			recipient: 'owner@example.com',
			variables: {
				amount: '9.50',
				billing_period: 'Every 3 months',
				card_brand: 'visa',
				card_last_four: '4242',
				currency: 'PEN',
				date: PAID_AT.toUTCString(),
				payer_email: 'owner@example.com',
				payment_id: 'mp-pay-1',
				plan: 'Pro',
			},
		});
	});

	test('falls back to the payer email Mercado Pago reports', () => {
		expect(receiptFor(source({ subscription: { ...subscription, payerEmail: null } }))?.recipient).toBe('mp-payer@example.com');
	});

	test('returns null when there is no email to send it to', () => {
		expect(receiptFor(source({ payerEmail: null, subscription: { ...subscription, payerEmail: '  ' } }))).toBeNull();
	});

	test('leaves unknown values empty and dates an undated payment now', () => {
		const receipt = receiptFor(source({ payment: { ...payment, cardLastFourDigits: null, paidAt: null, paymentMethodId: null }, plan: null, subscription: null }));

		expect(receipt?.variables).toMatchObject({ billing_period: '', card_brand: '', card_last_four: '', date: NOW.toUTCString(), plan: '' });
	});

	test('uses the plan frequency without a subscription', () => {
		expect(receiptFor(source({ subscription: null }))?.variables.billing_period).toBe('Monthly');
	});
});

describe('billingPeriodOf', () => {
	test('describes the charge frequency', () => {
		expect(billingPeriodOf(1, 'months')).toBe('Monthly');
		expect(billingPeriodOf(1, 'days')).toBe('Daily');
		expect(billingPeriodOf(6, 'months')).toBe('Every 6 months');
		expect(billingPeriodOf(15, 'days')).toBe('Every 15 days');
	});
});

describe('receiptFallback', () => {
	test('lists the payment data in plain text', () => {
		const receipt = receiptFor(source());
		if (!receipt) throw new Error('Expected a receipt.');

		const email = receiptFallback(receipt.variables);

		expect(email.subject).toBe('Your Templr receipt for payment mp-pay-1');
		expect(email.text).toContain('Amount: 9.50 PEN');
		expect(email.text).toContain('Plan: Pro');
		expect(email.text).toContain('Card: visa ending in 4242');
		expect(email.text).toContain('Payer: owner@example.com');
	});

	test('omits the lines of unknown values', () => {
		const receipt = receiptFor(source({ payment: { ...payment, cardLastFourDigits: null, paymentMethodId: null }, plan: null, subscription: null }));
		if (!receipt) throw new Error('Expected a receipt.');

		const { text } = receiptFallback(receipt.variables);

		expect(text).not.toContain('Plan:');
		expect(text).not.toContain('Card:');
		expect(text).not.toContain('Billing period:');
	});
});
