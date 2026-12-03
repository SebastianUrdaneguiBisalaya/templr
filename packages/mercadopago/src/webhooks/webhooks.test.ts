import { describe, expect, test } from 'bun:test';
import { createHmac } from 'node:crypto';
import { createMercadoPago } from '../mercadopago';
import type { Invoice } from '../payments/schemas';
import { fakeFetch, invoiceResponse, paymentResponse, planResponse, type Reply, subscriptionResponse } from '../test-helpers';
import { invoiceEventType } from './events';
import { signatureManifest, verifySignature } from './signature';

const secret = 'webhook-secret';
const now = 1_765_000_000_000;

function sign(dataId: string | null, requestId: string | null, ts: number): string {
	const v1 = createHmac('sha256', secret)
		.update(signatureManifest(dataId, requestId, String(ts)))
		.digest('hex');
	return `ts=${ts},v1=${v1}`;
}

function notification(type: string, dataId: string, options: { readonly signature?: string; readonly body?: string } = {}): Request {
	return new Request(`https://example.com/api/webhooks/mercadopago?data.id=${dataId}&type=${type}`, {
		body: options.body ?? JSON.stringify({ action: `${type}.updated`, data: { id: dataId }, id: 1, live_mode: false, type }),
		headers: { 'x-request-id': 'request-1', 'x-signature': options.signature ?? sign(dataId, 'request-1', now) },
		method: 'POST',
	});
}

function webhooks(...replies: readonly Reply[]) {
	const { calls, fetcher } = fakeFetch(...replies);
	const created = createMercadoPago({ accessToken: 'TEST-token', webhookSecret: secret }, { clock: () => now, fetch: fetcher });
	if (!created.ok) throw created.error;
	return { calls, webhooks: created.data.webhooks };
}

describe('verifySignature', () => {
	const base = { dataId: 'ABC123', now, requestId: 'request-1', secret, toleranceSeconds: 300 };

	test('accepts a valid signature, lowercasing alphanumeric ids', () => {
		expect(signatureManifest('ABC123', 'request-1', '1')).toBe('id:abc123;request-id:request-1;ts:1;');
		expect(verifySignature({ ...base, signature: sign('ABC123', 'request-1', now) })).toEqual({ data: { signedAt: now }, ok: true });
	});

	test('accepts timestamps in seconds', () => {
		const seconds = Math.floor(now / 1000);
		expect(verifySignature({ ...base, signature: sign('ABC123', 'request-1', seconds) }).ok).toBe(true);
	});

	test('leaves out missing parts of the manifest', () => {
		expect(signatureManifest(null, null, '1')).toBe('ts:1;');
		expect(verifySignature({ ...base, dataId: null, requestId: null, signature: sign(null, null, now) }).ok).toBe(true);
	});

	test('rejects missing, malformed, forged and stale signatures', () => {
		const forged = createHmac('sha256', 'other-secret')
			.update(signatureManifest('ABC123', 'request-1', String(now)))
			.digest('hex');
		const cases = [null, 'garbage', `ts=${now},v1=${forged}`, sign('ABC123', 'request-1', now - 301_000), sign('OTHER', 'request-1', now)];
		for (const signature of cases) expect(verifySignature({ ...base, signature }).error?.code).toBe('invalid_signature');
	});

	test('skips the age check when the tolerance is 0', () => {
		expect(verifySignature({ ...base, signature: sign('ABC123', 'request-1', now - 10_000_000), toleranceSeconds: 0 }).ok).toBe(true);
	});
});

describe('webhooks.handle', () => {
	test('rejects an invalid signature without calling Mercado Pago', async () => {
		const { calls, webhooks: hooks } = webhooks({ body: paymentResponse, status: 200 });
		const result = await hooks.handle(notification('payment', '1234567890', { signature: sign('1234567890', 'request-1', now - 600_000) }));

		expect(result.error?.code).toBe('invalid_signature');
		expect(calls).toHaveLength(0);
	});

	test('rejects bodies that are not notifications or do not match the signed id', async () => {
		const { webhooks: hooks } = webhooks({ body: paymentResponse, status: 200 });
		const notJson = await hooks.handle(notification('payment', '1', { body: 'nope' }));
		const otherResource = await hooks.handle(notification('payment', '1', { body: JSON.stringify({ data: { id: '2' }, type: 'payment' }) }));

		expect(notJson.error?.code).toBe('invalid_notification');
		expect(otherResource.error?.code).toBe('invalid_notification');
	});

	test('confirms a payment by fetching it again', async () => {
		const { calls, webhooks: hooks } = webhooks({ body: paymentResponse, status: 200 });
		const result = await hooks.handle(notification('payment', '1234567890'));

		expect(calls[0]?.url).toBe('https://api.mercadopago.com/v1/payments/1234567890');
		expect(result.data?.type).toBe('payment.approved');
		expect(result.data?.liveMode).toBe(false);
	});

	test('takes the state from Mercado Pago, not from the notification', async () => {
		const { webhooks: hooks } = webhooks({ body: { ...paymentResponse, status: 'rejected' }, status: 200 });
		const result = await hooks.handle(notification('payment', '1234567890', { body: JSON.stringify({ data: { id: '1234567890' }, status: 'approved', type: 'payment' }) }));
		expect(result.data?.type).toBe('payment.rejected');
	});

	test('maps invoices, subscriptions and plans to typed events', async () => {
		const { calls, webhooks: hooks } = webhooks(
			{ body: { ...invoiceResponse, payment: { id: 1, status: 'rejected' }, retry_attempt: 2, status: 'recycling' }, status: 200 },
			{ body: { ...subscriptionResponse, status: 'cancelled' }, status: 200 },
			{ body: planResponse, status: 200 }
		);
		const invoice = await hooks.handle(notification('subscription_authorized_payment', '6114264375'));
		const subscription = await hooks.handle(notification('subscription_preapproval', subscriptionResponse.id));
		const plan = await hooks.handle(notification('subscription_preapproval_plan', planResponse.id));

		expect(calls.map(call => new URL(call.url).pathname)).toEqual(['/authorized_payments/6114264375', `/preapproval/${subscriptionResponse.id}`, `/preapproval_plan/${planResponse.id}`]);
		expect([invoice.data?.type, subscription.data?.type, plan.data?.type]).toEqual(['invoice.retrying', 'subscription.cancelled', 'plan.updated']);
	});

	test('gives duplicated notifications the same event id', async () => {
		const { webhooks: hooks } = webhooks({ body: paymentResponse, status: 200 });
		const first = await hooks.handle(notification('payment', '1234567890'));
		const second = await hooks.handle(notification('payment', '1234567890'));
		expect(first.data?.id).toBe(second.data?.id ?? '');
	});

	test('ignores unknown topics without calling Mercado Pago', async () => {
		const { calls, webhooks: hooks } = webhooks({ body: {}, status: 200 });
		const result = await hooks.handle(notification('mp-connect', '1'));
		expect(result.data?.type).toBe('ignored');
		expect(calls).toHaveLength(0);
	});

	test('fails when Mercado Pago cannot confirm the resource, so it retries later', async () => {
		const { webhooks: hooks } = webhooks({ body: { message: 'down' }, status: 503 });
		const result = await hooks.handle(notification('payment', '1234567890'));
		expect(result.error?.code).toBe('provider_error');
	});

	test('requires a webhook secret', async () => {
		const created = createMercadoPago({ accessToken: 'TEST-token' }, { fetch: fakeFetch().fetcher });
		const result = await created.data?.webhooks.handle(notification('payment', '1'));
		expect(result?.error?.code).toBe('invalid_configuration');
	});
});

describe('invoiceEventType', () => {
	const invoice = (status: Invoice['status'], paymentStatus: NonNullable<Invoice['payment']>['status'] | null): Invoice => ({
		amount: 9.99,
		createdAt: null,
		currency: 'USD',
		debitDate: null,
		externalReference: null,
		id: '1',
		payment: paymentStatus ? { id: '2', status: paymentStatus, statusDetail: null } : null,
		retryAttempt: 0,
		status,
		subscriptionId: 'sub',
		title: null,
		updatedAt: null,
	});

	test('maps every invoice state', () => {
		expect(invoiceEventType(invoice('scheduled', null))).toBe('invoice.scheduled');
		expect(invoiceEventType(invoice('recycling', 'rejected'))).toBe('invoice.retrying');
		expect(invoiceEventType(invoice('cancelled', null))).toBe('invoice.cancelled');
		expect(invoiceEventType(invoice('processed', 'approved'))).toBe('invoice.paid');
		expect(invoiceEventType(invoice('processed', 'refunded'))).toBe('invoice.paid');
		expect(invoiceEventType(invoice('processed', 'in_process'))).toBe('invoice.pending');
		expect(invoiceEventType(invoice('processed', 'rejected'))).toBe('invoice.failed');
		expect(invoiceEventType(invoice('processed', null))).toBe('invoice.failed');
	});
});
