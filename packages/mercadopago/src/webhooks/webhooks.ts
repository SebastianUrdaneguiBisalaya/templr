/**
 * Webhook handling: verifies the signature, fetches the notified resource again
 * from Mercado Pago (never trusting the notification body) and returns a typed event.
 *
 * @module
 */

import { z } from 'zod';
import type { ResolvedConfig } from '../client/config';
import { failure, fromZodError, MercadoPagoError, success } from '../errors';
import type { Payments } from '../payments/payments';
import type { Plans } from '../plans/plans';
import type { Subscriptions } from '../subscriptions/subscriptions';
import type { MercadoPagoResult } from '../types';
import { invoiceEventType, type WebhookEvent } from './events';
import { verifySignature } from './signature';

/** The body Mercado Pago posts to the webhook URL. Only the fields used here are read. */
const notificationSchema = z.object({
	action: z.string().nullish(),
	data: z.object({ id: z.union([z.string().min(1), z.number()]).transform(String) }),
	live_mode: z.boolean().nullish(),
	topic: z.string().nullish(),
	type: z.string().nullish(),
});

/** Operations on webhooks. */
export interface Webhooks {
	/**
	 * Handles a webhook request. Answer Mercado Pago with 200 when it succeeds
	 * (also for `ignored` events), with 401 on `invalid_signature`, with 400 on
	 * `invalid_notification`, and with 500 otherwise so Mercado Pago retries it.
	 *
	 * Mercado Pago may deliver the same notification more than once: store the
	 * event `id` and skip the ones already processed.
	 *
	 * @param request - The incoming request, as received by a route handler.
	 *
	 * @example
	 * ```ts
	 * export async function POST(request: Request) {
	 * 	const event = await mercadoPago.webhooks.handle(request);
	 * 	if (!event.ok) return new Response(null, { status: event.error.code === 'invalid_signature' ? 401 : 500 });
	 * 	if (event.data.type === 'invoice.paid') await markPaid(event.data.invoice);
	 * 	return new Response(null, { status: 200 });
	 * }
	 * ```
	 */
	handle(request: Request): Promise<MercadoPagoResult<WebhookEvent>>;
}

/** What the webhook handler depends on. */
export interface WebhookDependencies {
	/** Returns the current time in milliseconds. */
	readonly clock: () => number;
	readonly config: ResolvedConfig;
	readonly payments: Payments;
	readonly plans: Plans;
	readonly subscriptions: Subscriptions;
}

/**
 * Creates the webhook operations.
 *
 * @param dependencies - The configuration, the clock and the operations used to fetch resources.
 */
export function createWebhooks(dependencies: WebhookDependencies): Webhooks {
	const { clock, config, payments, plans, subscriptions } = dependencies;

	return {
		async handle(request) {
			if (!config.webhookSecret) return failure(new MercadoPagoError('invalid_configuration', 'A webhook secret is required to handle webhooks.'));

			const url = new URL(request.url);
			const queryDataId = url.searchParams.get('data.id') ?? url.searchParams.get('id');
			const verified = verifySignature({
				dataId: queryDataId,
				now: clock(),
				requestId: request.headers.get('x-request-id'),
				secret: config.webhookSecret,
				signature: request.headers.get('x-signature'),
				toleranceSeconds: config.signatureToleranceSeconds,
			});
			if (!verified.ok) return verified;

			const text = await request.text().catch(() => '');
			let body: object | null = null;
			try {
				body = JSON.parse(text);
			} catch {
				return failure(new MercadoPagoError('invalid_notification', 'The webhook body is not JSON.', { statusCode: 400 }));
			}
			const parsed = notificationSchema.safeParse(body);
			if (!parsed.success) return failure(fromZodError('invalid_notification', 'The webhook body is not a Mercado Pago notification.', parsed.error));

			const notification = parsed.data;
			const resourceId = notification.data.id;
			// The signature covers the query `data.id`; a body pointing at another resource is rejected.
			if (queryDataId !== null && queryDataId.toLowerCase() !== resourceId.toLowerCase()) {
				return failure(new MercadoPagoError('invalid_notification', 'The notification body does not match the signed resource.', { statusCode: 400 }));
			}

			const topic = notification.type ?? notification.topic ?? url.searchParams.get('type') ?? url.searchParams.get('topic') ?? '';
			const liveMode = notification.live_mode ?? null;

			switch (topic) {
				case 'payment': {
					const payment = await payments.getPayment(resourceId);
					if (!payment.ok) return payment;
					return success({
						id: `payment:${payment.data.id}:${payment.data.status}:${payment.data.updatedAt ?? ''}`,
						liveMode,
						payment: payment.data,
						type: `payment.${payment.data.status}`,
					});
				}
				case 'subscription_authorized_payment':
				case 'authorized_payment': {
					const invoice = await payments.getInvoice(resourceId);
					if (!invoice.ok) return invoice;
					const type = invoiceEventType(invoice.data);
					return success({ id: `invoice:${invoice.data.id}:${type}:${invoice.data.retryAttempt}:${invoice.data.updatedAt ?? ''}`, invoice: invoice.data, liveMode, type });
				}
				case 'subscription_preapproval':
				case 'preapproval': {
					const subscription = await subscriptions.get(resourceId);
					if (!subscription.ok) return subscription;
					const { data } = subscription;
					return success({ id: `subscription:${data.id}:${data.status}:${data.updatedAt ?? ''}`, liveMode, subscription: data, type: `subscription.${data.status}` });
				}
				case 'subscription_preapproval_plan': {
					const plan = await plans.get(resourceId);
					if (!plan.ok) return plan;
					return success({ id: `plan:${plan.data.id}:${plan.data.updatedAt ?? ''}`, liveMode, plan: plan.data, type: 'plan.updated' });
				}
				default:
					return success({ id: `ignored:${topic}:${resourceId}`, liveMode, topic, type: 'ignored' });
			}
		},
	};
}
