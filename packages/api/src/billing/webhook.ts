/**
 * Response of the Mercado Pago webhook (`/api/billing/webhook`). The route
 * handler only passes the request: `@templr/mercadopago` verifies the
 * signature and re-fetches the notified resource, and `@templr/billing`
 * applies the confirmed event once. The receipts it queued are sent after the
 * response, so Mercado Pago never waits for an email.
 *
 * @module
 */

import type { BillingService, ReceiptOutbox } from '@templr/billing';
import { logger } from '@templr/logging';
import type { MercadoPago } from '@templr/mercadopago';

/** The billing the webhook needs. */
export interface BillingWebhookDeps {
	readonly mercadoPago: Pick<MercadoPago, 'webhooks'>;
	readonly receipts: Pick<ReceiptOutbox, 'sendDue'>;
	readonly service: Pick<BillingService, 'applyEvent'>;
}

/** Runs a task after the response is sent, e.g. `after` of `next/server`. */
export type AfterResponse = (task: () => Promise<void>) => void;

const log = logger.child({ module: 'billing-webhook' });

const empty = (status: number) => new Response(null, { headers: { 'Cache-Control': 'no-store' }, status });

/**
 * Handles a Mercado Pago notification and answers:
 *
 * - 404 when billing is not configured (`billing` is `null`).
 * - 401 when the signature is invalid (logged), 400 when the notification is malformed.
 * - 500 when Mercado Pago or the database failed, so Mercado Pago retries it.
 * - 200 otherwise, also for ignored and already processed events, and for
 *   resources Mercado Pago no longer finds (logged), which no retry can fix.
 *
 * When the event changed the stored data, the due receipts are sent after the
 * response; a receipt that fails is retried by the receipts schedule.
 *
 * @param request - The incoming request.
 * @param billing - The billing of the instance, or `null`.
 * @param afterResponse - Runs the receipt sends after the response.
 */
export async function billingWebhookResponse(request: Request, billing: BillingWebhookDeps | null, afterResponse: AfterResponse): Promise<Response> {
	if (!billing) return empty(404);

	const event = await billing.mercadoPago.webhooks.handle(request);
	if (!event.ok) {
		if (event.error.code === 'invalid_signature') {
			// Usually a wrong `MERCADOPAGO_WEBHOOK_SECRET`, or a webhook configured on another application.
			log.warn({ code: event.error.code }, 'Mercado Pago webhook rejected: invalid signature');
			return empty(401);
		}
		if (event.error.code === 'invalid_notification') return empty(400);
		if (event.error.code === 'not_found') {
			// Retrying cannot make it exist (e.g. a simulated notification), so Mercado Pago must stop.
			log.warn({ code: event.error.code }, 'Mercado Pago webhook ignored: the notified resource does not exist');
			return empty(200);
		}
		log.error({ code: event.error.code, err: event.error }, 'Mercado Pago webhook could not be confirmed');
		return empty(500);
	}

	const applied = await billing.service.applyEvent(event.data);
	if (!applied.ok) {
		log.error({ code: applied.error.code, err: applied.error, eventType: event.data.type }, 'Mercado Pago webhook could not be applied');
		return empty(500);
	}
	if (applied.data.applied) afterResponse(() => sendReceipts(billing.receipts));
	return empty(200);
}

/** Sends the due receipts, logging what failed; never throws. */
async function sendReceipts(receipts: Pick<ReceiptOutbox, 'sendDue'>): Promise<void> {
	const sent = await receipts.sendDue();
	if (!sent.ok) log.error({ code: sent.error.code, err: sent.error }, 'Receipts could not be sent');
	else if (sent.data.retrying > 0 || sent.data.failed > 0) log.warn(sent.data, 'Some receipts could not be sent');
}
