/**
 * The entry point: validates the configuration and wires every feature.
 *
 * @module
 */

import { configSchema, type MercadoPagoConfig } from './client/config';
import { createHttpClient, type Fetch } from './client/http';
import { failure, fromZodError, success } from './errors';
import { createPayments, type Payments } from './payments/payments';
import { createPlans, type Plans } from './plans/plans';
import { createSubscriptions, type Subscriptions } from './subscriptions/subscriptions';
import type { MercadoPagoResult } from './types';
import { createWebhooks, type Webhooks } from './webhooks/webhooks';

/** A configured Mercado Pago client. */
export interface MercadoPago {
	/** Invoices (scheduled charges of a subscription) and payments. */
	readonly payments: Payments;
	/** Subscription plans. */
	readonly plans: Plans;
	/** Subscriptions of payers to plans. */
	readonly subscriptions: Subscriptions;
	/** Webhook verification and confirmed events. */
	readonly webhooks: Webhooks;
}

/** Replaceable runtime dependencies, mainly for tests. */
export interface MercadoPagoRuntime {
	/** Returns the current time in milliseconds. Defaults to `Date.now`. */
	readonly clock?: () => number;
	/** The `fetch` implementation. Defaults to the global one. */
	readonly fetch?: Fetch;
}

/**
 * Creates a Mercado Pago client from the seller's credentials. Fails with
 * `invalid_configuration` when the configuration is invalid.
 *
 * @param config - The credentials and options.
 * @param runtime - Replaceable runtime dependencies.
 *
 * @example
 * ```ts
 * const created = createMercadoPago({ accessToken: process.env.MP_ACCESS_TOKEN, webhookSecret: process.env.MP_WEBHOOK_SECRET });
 * if (!created.ok) throw created.error;
 * const mercadoPago = created.data;
 * ```
 */
export function createMercadoPago(config: MercadoPagoConfig, runtime: MercadoPagoRuntime = {}): MercadoPagoResult<MercadoPago> {
	const parsed = configSchema.safeParse(config);
	if (!parsed.success) return failure(fromZodError('invalid_configuration', 'Invalid Mercado Pago configuration.', parsed.error));

	const http = createHttpClient(parsed.data, runtime.fetch);
	const plans = createPlans(http);
	const subscriptions = createSubscriptions(http);
	const payments = createPayments(http);
	const webhooks = createWebhooks({ clock: runtime.clock ?? Date.now, config: parsed.data, payments, plans, subscriptions });

	return success({ payments, plans, subscriptions, webhooks });
}
