/**
 * Inputs and outputs of the billing operations.
 *
 * @module
 */

import type { billingPayments, billingPlans, billingSubscriptions } from '@templr/database/schema';
import { z } from 'zod';

/** A stored plan. */
export type BillingPlanRow = typeof billingPlans.$inferSelect;

/** A stored subscription. */
export type BillingSubscriptionRow = typeof billingSubscriptions.$inferSelect;

/** A stored payment. */
export type BillingPaymentRow = typeof billingPayments.$inferSelect;

/** A plan offered on the billing page. */
export type BillingPlan = Pick<BillingPlanRow, 'amount' | 'currency' | 'description' | 'frequency' | 'frequencyType' | 'id' | 'name'>;

/** A subscription of the user. */
export type BillingSubscription = Pick<
	BillingSubscriptionRow,
	'amount' | 'cancelledAt' | 'createdAt' | 'currency' | 'frequency' | 'frequencyType' | 'id' | 'nextPaymentAt' | 'paidUntil' | 'planId' | 'status'
>;

/** A payment of the user. Never holds card numbers or tokens. */
export type BillingPayment = Pick<BillingPaymentRow, 'amount' | 'amountRefunded' | 'cardLastFourDigits' | 'createdAt' | 'currency' | 'id' | 'paidAt' | 'paymentMethodId' | 'status' | 'statusDetail'>;

/** Everything the billing page shows. */
export interface BillingOverview {
	/** The latest payments, newest first. */
	readonly payments: readonly BillingPayment[];
	/** The active plans, in page order. */
	readonly plans: readonly BillingPlan[];
	/** The subscription whose plan still applies: the one not cancelled, or a cancelled one until its paid period ends. */
	readonly subscription: BillingSubscription | null;
}

/** Schema of {@link SubscribeInput}. */
export const subscribeInputSchema = z.object({
	/** The card token created in the browser by Mercado Pago's code. */
	cardTokenId: z.string().trim().min(1).max(256),
	/** The payer's email; it must match the email used to create the card token. */
	payerEmail: z.email(),
	/** The id of the plan in Templr. */
	planId: z.uuid(),
});

/** A subscription request from the billing page. */
export type SubscribeInput = z.input<typeof subscribeInputSchema>;

/** Schema of {@link CreateBillingPlanInput}. */
export const createBillingPlanInputSchema = z.object({
	amount: z.number().positive(),
	/** Where Mercado Pago sends the payer back, e.g. the billing page URL. */
	backUrl: z.url(),
	currency: z
		.string()
		.trim()
		.toUpperCase()
		.regex(/^[A-Z]{3}$/),
	description: z.string().trim().max(500).default(''),
	frequency: z.int().positive(),
	frequencyType: z.enum(['days', 'months']),
	name: z.string().trim().min(1).max(100),
	position: z.int().nonnegative().default(0),
	/** The key of the tier the plan sells, e.g. `pro`. */
	tier: z.string().trim().min(1).max(32),
});

/** A plan to create in Mercado Pago and store. */
export type CreateBillingPlanInput = z.input<typeof createBillingPlanInputSchema>;

/** Picks the public fields of a plan row. */
export function toBillingPlan(row: BillingPlanRow): BillingPlan {
	return { amount: row.amount, currency: row.currency, description: row.description, frequency: row.frequency, frequencyType: row.frequencyType, id: row.id, name: row.name };
}

/** Picks the public fields of a subscription row. */
export function toBillingSubscription(row: BillingSubscriptionRow): BillingSubscription {
	return {
		amount: row.amount,
		cancelledAt: row.cancelledAt,
		createdAt: row.createdAt,
		currency: row.currency,
		frequency: row.frequency,
		frequencyType: row.frequencyType,
		id: row.id,
		nextPaymentAt: row.nextPaymentAt,
		paidUntil: row.paidUntil,
		planId: row.planId,
		status: row.status,
	};
}

/** Picks the public fields of a payment row. */
export function toBillingPayment(row: BillingPaymentRow): BillingPayment {
	return {
		amount: row.amount,
		amountRefunded: row.amountRefunded,
		cardLastFourDigits: row.cardLastFourDigits,
		createdAt: row.createdAt,
		currency: row.currency,
		id: row.id,
		paidAt: row.paidAt,
		paymentMethodId: row.paymentMethodId,
		status: row.status,
		statusDetail: row.statusDetail,
	};
}
