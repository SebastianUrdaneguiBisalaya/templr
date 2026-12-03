/**
 * Subscriptions: a payer's authorization to be charged on every period of a plan.
 *
 * Changing plans is not prorated and there is no plan change operation: cancel
 * the current subscription and create a new one for the other plan.
 *
 * @module
 */

import { type HttpClient, segment } from '../client/http';
import { compact, pageSchema, parseInput } from '../shared/schemas';
import type { MercadoPagoResult, Page, WriteOptions } from '../types';
import {
	type ChangeCardInput,
	type CreateSubscriptionInput,
	changeCardInputSchema,
	createSubscriptionInputSchema,
	type ListSubscriptionsInput,
	listSubscriptionsInputSchema,
	type Subscription,
	subscriptionSchema,
} from './schemas';

/** Operations on subscriptions. */
export interface Subscriptions {
	/**
	 * Cancels a subscription. It is final: a cancelled subscription is never
	 * charged again and cannot be resumed.
	 */
	cancel(id: string, options?: WriteOptions): Promise<MercadoPagoResult<Subscription>>;
	/** Replaces the card charged by a subscription with a new card token. */
	changeCard(id: string, input: ChangeCardInput, options?: WriteOptions): Promise<MercadoPagoResult<Subscription>>;
	/**
	 * Subscribes a payer to a plan with a card token, already authorized: Mercado
	 * Pago charges the first period (or starts the free trial) right away.
	 *
	 * @example
	 * ```ts
	 * const subscription = await mercadoPago.subscriptions.create({
	 * 	cardTokenId: tokenFromTheBrowser, externalReference: 'account_123',
	 * 	payerEmail: 'jane@example.com', planId: plan.id,
	 * });
	 * ```
	 */
	create(input: CreateSubscriptionInput, options?: WriteOptions): Promise<MercadoPagoResult<Subscription>>;
	/** Gets a subscription by id. */
	get(id: string): Promise<MercadoPagoResult<Subscription>>;
	/** Lists subscriptions, newest first. */
	list(input?: ListSubscriptionsInput): Promise<MercadoPagoResult<Page<Subscription>>>;
	/** Pauses a subscription: no charges until it is resumed. */
	pause(id: string, options?: WriteOptions): Promise<MercadoPagoResult<Subscription>>;
	/** Resumes a paused subscription. */
	resume(id: string, options?: WriteOptions): Promise<MercadoPagoResult<Subscription>>;
}

/**
 * Creates the subscription operations.
 *
 * @param http - The HTTP client.
 */
export function createSubscriptions(http: HttpClient): Subscriptions {
	const update = async (id: string, body: object, options: WriteOptions) =>
		await http.request({ body, idempotencyKey: options.idempotencyKey, method: 'PUT', path: `/preapproval/${segment(id)}`, schema: subscriptionSchema });

	return {
		async cancel(id, options = {}) {
			return await update(id, { status: 'cancelled' }, options);
		},
		async changeCard(id, input, options = {}) {
			const parsed = parseInput(changeCardInputSchema, input, 'Invalid card token.');
			if (!parsed.ok) return parsed;
			return await update(id, { card_token_id: parsed.data.cardTokenId }, options);
		},
		async create(input, options = {}) {
			const parsed = parseInput(createSubscriptionInputSchema, input, 'Invalid subscription.');
			if (!parsed.ok) return parsed;
			const body = compact({
				back_url: parsed.data.backUrl,
				card_token_id: parsed.data.cardTokenId,
				external_reference: parsed.data.externalReference,
				payer_email: parsed.data.payerEmail,
				preapproval_plan_id: parsed.data.planId,
				status: 'authorized',
			});
			return await http.request({ body, idempotencyKey: options.idempotencyKey, method: 'POST', path: '/preapproval', schema: subscriptionSchema });
		},
		async get(id) {
			return await http.request({ method: 'GET', path: `/preapproval/${segment(id)}`, schema: subscriptionSchema });
		},
		async list(input = {}) {
			const parsed = parseInput(listSubscriptionsInputSchema, input, 'Invalid subscription search.');
			if (!parsed.ok) return parsed;
			const query = {
				external_reference: parsed.data.externalReference,
				limit: parsed.data.limit,
				offset: parsed.data.offset,
				payer_email: parsed.data.payerEmail,
				preapproval_plan_id: parsed.data.planId,
				sort: 'date_created:desc',
				status: parsed.data.status,
			};
			return await http.request({ method: 'GET', path: '/preapproval/search', query, schema: pageSchema(subscriptionSchema) });
		},
		async pause(id, options = {}) {
			return await update(id, { status: 'paused' }, options);
		},
		async resume(id, options = {}) {
			return await update(id, { status: 'authorized' }, options);
		},
	};
}
