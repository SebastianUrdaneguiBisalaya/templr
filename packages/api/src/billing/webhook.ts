/**
 * Response of the Mercado Pago webhook (`/api/billing/webhook`). The route
 * handler only passes the request: `@templr/mercadopago` verifies the
 * signature and re-fetches the notified resource, and `@templr/billing`
 * applies the confirmed event once.
 *
 * @module
 */

import type { BillingService } from '@templr/billing';
import { logger } from '@templr/logging';
import type { MercadoPago } from '@templr/mercadopago';

/** The billing the webhook needs. */
export interface BillingWebhookDeps {
	readonly mercadoPago: Pick<MercadoPago, 'webhooks'>;
	readonly service: Pick<BillingService, 'applyEvent'>;
}

const log = logger.child({ module: 'billing-webhook' });

const empty = (status: number) => new Response(null, { headers: { 'Cache-Control': 'no-store' }, status });

/**
 * Handles a Mercado Pago notification and answers:
 *
 * - 404 when billing is not configured (`billing` is `null`).
 * - 401 when the signature is invalid, 400 when the notification is malformed.
 * - 500 when Mercado Pago or the database failed, so Mercado Pago retries it.
 * - 200 otherwise, also for ignored and already processed events.
 *
 * @param request - The incoming request.
 * @param billing - The billing of the instance, or `null`.
 */
export async function billingWebhookResponse(request: Request, billing: BillingWebhookDeps | null): Promise<Response> {
	if (!billing) return empty(404);

	const event = await billing.mercadoPago.webhooks.handle(request);
	if (!event.ok) {
		if (event.error.code === 'invalid_signature') return empty(401);
		if (event.error.code === 'invalid_notification') return empty(400);
		log.error({ code: event.error.code, err: event.error }, 'Mercado Pago webhook could not be confirmed');
		return empty(500);
	}

	const applied = await billing.service.applyEvent(event.data);
	if (!applied.ok) {
		log.error({ code: applied.error.code, err: applied.error, eventType: event.data.type }, 'Mercado Pago webhook could not be applied');
		return empty(500);
	}
	return empty(200);
}
