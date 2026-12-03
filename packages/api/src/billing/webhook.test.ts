import { describe, expect, test } from 'bun:test';
import { BillingError, type BillingResult } from '@templr/billing/errors';
import { MercadoPagoError, type MercadoPagoResult, type WebhookEvent } from '@templr/mercadopago';
import { type BillingWebhookDeps, billingWebhookResponse } from './webhook';

const event: WebhookEvent = { id: 'evt-1', liveMode: false, topic: 'merchant_order', type: 'ignored' };
const request = () => new Request('https://app.example.com/api/billing/webhook?data.id=1', { body: '{}', method: 'POST' });

function billing(handled: MercadoPagoResult<WebhookEvent>, applied: BillingResult<{ readonly applied: boolean }> = { data: { applied: true }, ok: true }) {
	const events: WebhookEvent[] = [];
	const deps: BillingWebhookDeps = {
		mercadoPago: { webhooks: { handle: () => Promise.resolve(handled) } },
		service: {
			applyEvent: confirmed => {
				events.push(confirmed);
				return Promise.resolve(applied);
			},
		},
	};
	return { deps, events };
}

describe('billingWebhookResponse', () => {
	test('answers 404 when billing is not configured', async () => {
		expect((await billingWebhookResponse(request(), null)).status).toBe(404);
	});

	test('applies the confirmed event and answers 200', async () => {
		const { deps, events } = billing({ data: event, ok: true });
		expect((await billingWebhookResponse(request(), deps)).status).toBe(200);
		expect(events).toEqual([event]);
	});

	test('rejects an invalid signature with 401 without applying anything', async () => {
		const { deps, events } = billing({ error: new MercadoPagoError('invalid_signature', 'Bad signature.'), ok: false });
		expect((await billingWebhookResponse(request(), deps)).status).toBe(401);
		expect(events).toEqual([]);
	});

	test('rejects a malformed notification with 400', async () => {
		const { deps } = billing({ error: new MercadoPagoError('invalid_notification', 'Bad body.'), ok: false });
		expect((await billingWebhookResponse(request(), deps)).status).toBe(400);
	});

	test('answers 500 when the resource cannot be re-fetched or stored, so Mercado Pago retries', async () => {
		const unreachable = billing({ error: new MercadoPagoError('timeout', 'Timeout.'), ok: false });
		expect((await billingWebhookResponse(request(), unreachable.deps)).status).toBe(500);
		const failing = billing({ data: event, ok: true }, { error: new BillingError('database_error', 'Down.'), ok: false });
		expect((await billingWebhookResponse(request(), failing.deps)).status).toBe(500);
	});
});
