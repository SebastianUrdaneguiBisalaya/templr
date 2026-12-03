/**
 * The normalized events returned for confirmed webhooks.
 *
 * @module
 */

import type { Invoice, Payment, PaymentStatus } from '../payments/schemas';
import type { Plan } from '../plans/schemas';
import type { Subscription, SubscriptionStatus } from '../subscriptions/schemas';

/**
 * What happened to an invoice (one scheduled charge of a subscription):
 *
 * - `invoice.scheduled`: waiting for its debit date.
 * - `invoice.paid`: charged.
 * - `invoice.pending`: the payment is not resolved yet.
 * - `invoice.retrying`: the charge was rejected; Mercado Pago will retry it (up to 4 retries within 10 days).
 * - `invoice.failed`: rejected after the last retry; it will not be charged again. After 3 failed invoices
 *   Mercado Pago cancels the subscription, which arrives as a `subscription.cancelled` event.
 * - `invoice.cancelled`: it will not be charged.
 */
export type InvoiceEventType = 'invoice.scheduled' | 'invoice.paid' | 'invoice.pending' | 'invoice.retrying' | 'invoice.failed' | 'invoice.cancelled';

/** Fields shared by every event. */
interface BaseEvent {
	/**
	 * A stable id for the resource in its confirmed state. A duplicated
	 * notification yields the same id: store it to process each event once.
	 */
	readonly id: string;
	/** Whether the notification came from production (`true`) or test credentials (`false`), when known. */
	readonly liveMode: boolean | null;
}

/** A plan was created or changed. */
export interface PlanEvent extends BaseEvent {
	readonly plan: Plan;
	readonly type: 'plan.updated';
}

/** A subscription changed; the type carries its confirmed status. */
export interface SubscriptionEvent extends BaseEvent {
	readonly subscription: Subscription;
	readonly type: `subscription.${SubscriptionStatus}`;
}

/** An invoice of a subscription changed. */
export interface InvoiceEvent extends BaseEvent {
	readonly invoice: Invoice;
	readonly type: InvoiceEventType;
}

/** A payment changed; the type carries its confirmed status (e.g. `payment.approved`, `payment.refunded`). */
export interface PaymentEvent extends BaseEvent {
	readonly payment: Payment;
	readonly type: `payment.${PaymentStatus}`;
}

/** A notification of a topic this package does not handle. Answer it with 200 and ignore it. */
export interface IgnoredEvent extends BaseEvent {
	readonly topic: string;
	readonly type: 'ignored';
}

/** A confirmed webhook event: its data was fetched again from Mercado Pago, never taken from the notification. */
export type WebhookEvent = PlanEvent | SubscriptionEvent | InvoiceEvent | PaymentEvent | IgnoredEvent;

/** Maps an invoice to the type of its event. */
export function invoiceEventType(invoice: Invoice): InvoiceEventType {
	switch (invoice.status) {
		case 'scheduled':
			return 'invoice.scheduled';
		case 'recycling':
			return 'invoice.retrying';
		case 'cancelled':
			return 'invoice.cancelled';
		case 'processed': {
			const status = invoice.payment?.status;
			// A refund or chargeback happens after the charge; it arrives as a `payment.*` event.
			if (status === 'approved' || status === 'refunded' || status === 'charged_back' || status === 'in_mediation') return 'invoice.paid';
			if (status === 'pending' || status === 'in_process' || status === 'authorized') return 'invoice.pending';
			return 'invoice.failed';
		}
	}
}
