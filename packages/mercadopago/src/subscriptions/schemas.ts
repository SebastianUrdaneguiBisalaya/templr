/**
 * Schemas of the subscriptions (`/preapproval`).
 *
 * @module
 */

import { z } from 'zod';
import { frequencyTypeSchema, idSchema, paginationSchema } from '../shared/schemas';

/**
 * The status of a subscription:
 *
 * - `pending`: created but not yet authorized.
 * - `authorized`: active; Mercado Pago charges it on every period.
 * - `paused`: no charges until it is resumed.
 * - `cancelled`: final; it is never charged again.
 */
export const subscriptionStatusSchema = z.enum(['pending', 'authorized', 'paused', 'cancelled']);

/** The status of a subscription. */
export type SubscriptionStatus = z.output<typeof subscriptionStatusSchema>;

/** A card token created in the browser by Mercado Pago's own code (MercadoPago.js, Secure Fields or Card Payment Brick). */
const cardTokenSchema = z.string().trim().min(1, 'The card token is required.');

/** Schema of {@link CreateSubscriptionInput}. */
export const createSubscriptionInputSchema = z.object({
	/** Where Mercado Pago sends the payer back. Defaults to the plan's. */
	backUrl: z.url().optional(),
	/** The card token. Card numbers and security codes must never reach the backend. */
	cardTokenId: cardTokenSchema,
	/** Your own reference to find the subscription later, e.g. a customer or account id. */
	externalReference: z.string().trim().min(1).max(256).optional(),
	/** The email of the payer. It must match the email used to create the card token. */
	payerEmail: z.email(),
	/** The id of the plan to subscribe to. */
	planId: z.string().trim().min(1),
});

/** Schema of {@link ListSubscriptionsInput}. */
export const listSubscriptionsInputSchema = paginationSchema.extend({
	/** Only the subscriptions with this reference. */
	externalReference: z.string().trim().min(1).optional(),
	/** Only the subscriptions of this payer. */
	payerEmail: z.email().optional(),
	/** Only the subscriptions of this plan. */
	planId: z.string().trim().min(1).optional(),
	/** Only the subscriptions with this status. */
	status: subscriptionStatusSchema.optional(),
});

/** Schema of the card token given to `subscriptions.changeCard`. */
export const changeCardInputSchema = z.object({ cardTokenId: cardTokenSchema });

/** A subscription of a payer to a plan. */
export type CreateSubscriptionInput = z.input<typeof createSubscriptionInputSchema>;

/** The filters and pagination of `subscriptions.list`. */
export type ListSubscriptionsInput = z.input<typeof listSubscriptionsInputSchema>;

/** The new card of a subscription. */
export type ChangeCardInput = z.input<typeof changeCardInputSchema>;

/** A subscription as returned by Mercado Pago, normalized. */
export const subscriptionSchema = z
	.object({
		auto_recurring: z
			.object({
				currency_id: z.string().nullish(),
				end_date: z.string().nullish(),
				frequency: z.number().nullish(),
				frequency_type: frequencyTypeSchema.nullish(),
				start_date: z.string().nullish(),
				transaction_amount: z.number().nullish(),
			})
			.nullish(),
		date_created: z.string().nullish(),
		external_reference: z.union([z.string(), z.number()]).nullish(),
		id: idSchema,
		last_modified: z.string().nullish(),
		next_payment_date: z.string().nullish(),
		payer_id: z.union([z.string(), z.number()]).nullish(),
		payment_method_id: z.union([z.string(), z.number()]).nullish(),
		preapproval_plan_id: z.string().nullish(),
		reason: z.string().nullish(),
		status: z.enum(['pending', 'authorized', 'paused', 'cancelled', 'canceled']).transform((status): SubscriptionStatus => (status === 'canceled' ? 'cancelled' : status)),
		summarized: z
			.object({
				charged_amount: z.number().nullish(),
				charged_quantity: z.number().nullish(),
				pending_charge_amount: z.number().nullish(),
				pending_charge_quantity: z.number().nullish(),
				semaphore: z.string().nullish(),
			})
			.nullish(),
	})
	.transform(subscription => ({
		amount: subscription.auto_recurring?.transaction_amount ?? null,
		chargedAmount: subscription.summarized?.charged_amount ?? null,
		chargedCount: subscription.summarized?.charged_quantity ?? null,
		createdAt: subscription.date_created ?? null,
		currency: subscription.auto_recurring?.currency_id ?? null,
		endsAt: subscription.auto_recurring?.end_date ?? null,
		externalReference: subscription.external_reference == null ? null : String(subscription.external_reference),
		frequency: subscription.auto_recurring?.frequency ?? null,
		frequencyType: subscription.auto_recurring?.frequency_type ?? null,
		id: subscription.id,
		nextPaymentDate: subscription.next_payment_date ?? null,
		payerId: subscription.payer_id == null ? null : String(subscription.payer_id),
		paymentMethodId: subscription.payment_method_id == null ? null : String(subscription.payment_method_id),
		pendingChargeAmount: subscription.summarized?.pending_charge_amount ?? null,
		pendingChargeCount: subscription.summarized?.pending_charge_quantity ?? null,
		planId: subscription.preapproval_plan_id ?? null,
		startsAt: subscription.auto_recurring?.start_date ?? null,
		status: subscription.status,
		title: subscription.reason ?? null,
		updatedAt: subscription.last_modified ?? null,
	}));

/** A subscription. */
export type Subscription = z.output<typeof subscriptionSchema>;
