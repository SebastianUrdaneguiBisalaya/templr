import { describe, expect, test } from 'bun:test';
import { BillingError, type BillingResult } from '@templr/billing/errors';
import { MercadoPagoError, type MercadoPagoResult, type WebhookEvent } from '@templr/mercadopago';
import { type AfterResponse, type BillingWebhookDeps, billingWebhookResponse } from './webhook';

const event: WebhookEvent = { id: 'evt-1', liveMode: false, topic: 'merchant_order', type: 'ignored' };
const request = () => new Request('https://app.example.com/api/billing/webhook?data.id=1', { body: '{}', method: 'POST' });

function billing(handled: MercadoPagoResult<WebhookEvent>, applied: BillingResult<{ readonly applied: boolean }> = { data: { applied: true }, ok: true }) {
	const events: WebhookEvent[] = [];
	const sends: string[] = [];
	const deps: BillingWebhookDeps = {
		mercadoPago: { webhooks: { handle: () => Promise.resolve(handled) } },
		receipts: {
			sendDue: () => {
				sends.push('sendDue');
				return Promise.resolve({ data: { failed: 0, retrying: 0, sent: 1 }, ok: true });
			},
		},
		service: {
			applyEvent: confirmed => {
				events.push(confirmed);
				return Promise.resolve(applied);
			},
		},
	};
	return { deps, events, sends };
}

/** Collects the tasks scheduled after the response, to run them later. */
function deferred() {
	const tasks: (() => Promise<void>)[] = [];
	const afterResponse: AfterResponse = task => {
		tasks.push(task);
	};
	return { afterResponse, run: () => Promise.all(tasks.map(task => task())), tasks };
}

describe('billingWebhookResponse', () => {
	test('answers 404 when billing is not configured', async () => {
		expect((await billingWebhookResponse(request(), null, deferred().afterResponse)).status).toBe(404);
	});

	test('applies the confirmed event and answers 200', async () => {
		const { deps, events } = billing({ data: event, ok: true });
		expect((await billingWebhookResponse(request(), deps, deferred().afterResponse)).status).toBe(200);
		expect(events).toEqual([event]);
	});

	test('rejects an invalid signature with 401 without applying anything', async () => {
		const { deps, events } = billing({ error: new MercadoPagoError('invalid_signature', 'Bad signature.'), ok: false });
		expect((await billingWebhookResponse(request(), deps, deferred().afterResponse)).status).toBe(401);
		expect(events).toEqual([]);
	});

	test('rejects a malformed notification with 400', async () => {
		const { deps } = billing({ error: new MercadoPagoError('invalid_notification', 'Bad body.'), ok: false });
		expect((await billingWebhookResponse(request(), deps, deferred().afterResponse)).status).toBe(400);
	});

	test('answers 200 without applying anything when the notified resource does not exist, so Mercado Pago stops retrying', async () => {
		const { deps, events } = billing({ error: new MercadoPagoError('not_found', 'Preapproval not found for ID: 123456'), ok: false });
		const later = deferred();
		expect((await billingWebhookResponse(request(), deps, later.afterResponse)).status).toBe(200);
		expect(events).toEqual([]);
		expect(later.tasks).toEqual([]);
	});

	test('answers 500 when the resource cannot be re-fetched or stored, so Mercado Pago retries', async () => {
		const unreachable = billing({ error: new MercadoPagoError('timeout', 'Timeout.'), ok: false });
		expect((await billingWebhookResponse(request(), unreachable.deps, deferred().afterResponse)).status).toBe(500);
		const failing = billing({ data: event, ok: true }, { error: new BillingError('database_error', 'Down.'), ok: false });
		expect((await billingWebhookResponse(request(), failing.deps, deferred().afterResponse)).status).toBe(500);
	});

	test('sends the due receipts only after the response', async () => {
		const { deps, sends } = billing({ data: event, ok: true });
		const later = deferred();

		const response = await billingWebhookResponse(request(), deps, later.afterResponse);

		expect(response.status).toBe(200);
		expect(sends).toEqual([]);
		await later.run();
		expect(sends).toEqual(['sendDue']);
	});

	test('sends nothing when the event changed nothing or failed', async () => {
		const unchanged = deferred();
		await billingWebhookResponse(request(), billing({ data: event, ok: true }, { data: { applied: false }, ok: true }).deps, unchanged.afterResponse);
		const failed = deferred();
		await billingWebhookResponse(request(), billing({ data: event, ok: true }, { error: new BillingError('database_error', 'Down.'), ok: false }).deps, failed.afterResponse);

		expect(unchanged.tasks).toEqual([]);
		expect(failed.tasks).toEqual([]);
	});
});
