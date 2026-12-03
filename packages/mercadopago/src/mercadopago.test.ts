import { describe, expect, test } from 'bun:test';
import { createMercadoPago, type MercadoPagoRuntime } from './mercadopago';
import { fakeFetch, invoiceResponse, paymentResponse, planResponse, subscriptionResponse } from './test-helpers';

function client(runtime: MercadoPagoRuntime) {
	const created = createMercadoPago({ accessToken: 'TEST-token', webhookSecret: 'secret' }, runtime);
	if (!created.ok) throw created.error;
	return created.data;
}

describe('createMercadoPago', () => {
	test('rejects an invalid configuration', () => {
		const created = createMercadoPago({ accessToken: '  ' });
		expect(created.ok).toBe(false);
		expect(created.error?.code).toBe('invalid_configuration');
	});
});

describe('plans', () => {
	test('creates a plan with the Mercado Pago body and normalizes the response', async () => {
		const { calls, fetcher } = fakeFetch({ body: planResponse, status: 201 });
		const result = await client({ fetch: fetcher }).plans.create({
			amount: 9.99,
			backUrl: 'https://example.com/billing',
			currency: 'usd',
			freeTrial: { frequency: 7, frequencyType: 'days' },
			frequency: 1,
			frequencyType: 'months',
			title: 'Pro',
		});

		expect(calls[0]?.url).toBe('https://api.mercadopago.com/preapproval_plan');
		expect(JSON.parse(calls[0]?.body ?? '')).toEqual({
			auto_recurring: { currency_id: 'USD', free_trial: { frequency: 7, frequency_type: 'days' }, frequency: 1, frequency_type: 'months', transaction_amount: 9.99 },
			back_url: 'https://example.com/billing',
			reason: 'Pro',
		});
		expect(result.data).toMatchObject({ amount: 9.99, currency: 'USD', frequency: 1, frequencyType: 'months', id: planResponse.id, status: 'active', title: 'Pro' });
	});

	test('validates the input before sending anything', async () => {
		const { calls, fetcher } = fakeFetch({ body: planResponse, status: 201 });
		const result = await client({ fetch: fetcher }).plans.create({ amount: 9.999, backUrl: 'not a url', currency: 'dollars', frequency: 0, frequencyType: 'months', title: '' });

		expect(calls).toHaveLength(0);
		expect(result.error?.code).toBe('validation_error');
		expect(result.error?.issues.map(issue => issue.split(':')[0])).toEqual(['amount', 'backUrl', 'currency', 'frequency', 'title']);
	});

	test('updates only the given fields and rejects empty updates', async () => {
		const { calls, fetcher } = fakeFetch({ body: planResponse, status: 200 });
		const plans = client({ fetch: fetcher }).plans;
		await plans.update(planResponse.id, { amount: 12 });
		const empty = await plans.update(planResponse.id, {});

		expect(calls[0]?.method).toBe('PUT');
		expect(JSON.parse(calls[0]?.body ?? '')).toEqual({ auto_recurring: { transaction_amount: 12 } });
		expect(empty.error?.code).toBe('validation_error');
	});

	test('lists plans as a page', async () => {
		const { calls, fetcher } = fakeFetch({ body: { paging: { limit: 20, offset: 0, total: 1 }, results: [planResponse] }, status: 200 });
		const result = await client({ fetch: fetcher }).plans.list();

		expect(calls[0]?.url).toContain('/preapproval_plan/search?');
		expect(result.data?.total).toBe(1);
		expect(result.data?.results[0]?.title).toBe('Pro');
	});
});

describe('subscriptions', () => {
	test('subscribes a payer with a card token, already authorized', async () => {
		const { calls, fetcher } = fakeFetch({ body: subscriptionResponse, status: 201 });
		const result = await client({ fetch: fetcher }).subscriptions.create(
			{ cardTokenId: 'card-token', externalReference: 'account_123', payerEmail: 'jane@example.com', planId: planResponse.id },
			{ idempotencyKey: 'subscribe-account_123' }
		);

		expect(JSON.parse(calls[0]?.body ?? '')).toEqual({
			card_token_id: 'card-token',
			external_reference: 'account_123',
			payer_email: 'jane@example.com',
			preapproval_plan_id: planResponse.id,
			status: 'authorized',
		});
		expect(calls[0]?.headers['x-idempotency-key']).toBe('subscribe-account_123');
		expect(result.data).toMatchObject({ externalReference: 'account_123', payerId: '123456', planId: planResponse.id, status: 'authorized' });
	});

	test('pauses, resumes, cancels and changes the card with PUT', async () => {
		const { calls, fetcher } = fakeFetch({ body: { ...subscriptionResponse, status: 'canceled' }, status: 200 });
		const subscriptions = client({ fetch: fetcher }).subscriptions;
		await subscriptions.pause('sub');
		await subscriptions.resume('sub');
		const cancelled = await subscriptions.cancel('sub');
		await subscriptions.changeCard('sub', { cardTokenId: 'new-token' });

		expect(calls.map(call => [call.method, call.url, JSON.parse(call.body ?? '')])).toEqual([
			['PUT', 'https://api.mercadopago.com/preapproval/sub', { status: 'paused' }],
			['PUT', 'https://api.mercadopago.com/preapproval/sub', { status: 'authorized' }],
			['PUT', 'https://api.mercadopago.com/preapproval/sub', { status: 'cancelled' }],
			['PUT', 'https://api.mercadopago.com/preapproval/sub', { card_token_id: 'new-token' }],
		]);
		expect(cancelled.data?.status).toBe('cancelled');
	});

	test('rejects an invalid payer email', async () => {
		const result = await client({ fetch: fakeFetch().fetcher }).subscriptions.create({ cardTokenId: 'token', payerEmail: 'jane', planId: 'plan' });
		expect(result.error?.code).toBe('validation_error');
	});
});

describe('payments', () => {
	test('gets invoices and payments, normalized', async () => {
		const { calls, fetcher } = fakeFetch({ body: invoiceResponse, status: 200 }, { body: paymentResponse, status: 200 });
		const payments = client({ fetch: fetcher }).payments;
		const invoice = await payments.getInvoice('6114264375');
		const payment = await payments.getPayment('1234567890');

		expect(calls.map(call => call.url)).toEqual(['https://api.mercadopago.com/authorized_payments/6114264375', 'https://api.mercadopago.com/v1/payments/1234567890']);
		expect(invoice.data).toMatchObject({ id: '6114264375', payment: { id: '1234567890', status: 'approved' }, status: 'processed', subscriptionId: subscriptionResponse.id });
		expect(payment.data).toMatchObject({ amount: 9.99, cardLastFourDigits: '4242', currency: 'USD', id: '1234567890', payerEmail: 'jane@example.com', status: 'approved' });
	});

	test('lists the invoices of a subscription', async () => {
		const { calls, fetcher } = fakeFetch({ body: { paging: { limit: 20, offset: 0, total: 1 }, results: [invoiceResponse] }, status: 200 });
		const page = await client({ fetch: fetcher }).payments.listInvoices(subscriptionResponse.id);

		expect(calls[0]?.url).toContain(`preapproval_id=${subscriptionResponse.id}`);
		expect(page.data?.results).toHaveLength(1);
	});
});
